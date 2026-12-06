/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DriveFileMeta {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

const DRIVE_FILES_API = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3/files";

async function handleDriveError(resp: Response, fallback: string): Promise<never> {
  const errJson: any = await resp.json().catch(() => ({}));
  const msg = errJson?.error?.message || errJson?.message || `${fallback} (HTTP ${resp.status})`;
  const error = new Error(msg) as Error & { code?: string; status?: number };
  error.status = resp.status;
  if (resp.status === 401) {
    error.code = "DRIVE_UNAUTHORIZED";
  }
  throw error;
}

export async function listAppDriveFiles(accessToken: string): Promise<DriveFileMeta[]> {
  const params = new URLSearchParams({
    q: "trashed = false",
    fields: "files(id,name,mimeType,size,modifiedTime,webViewLink)",
    orderBy: "modifiedTime desc",
    pageSize: "50"
  });

  const resp = await fetch(`${DRIVE_FILES_API}?${params.toString()}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  if (!resp.ok) {
    await handleDriveError(resp, "Failed to list Google Drive files");
  }

  const data: any = await resp.json();
  return Array.isArray(data?.files) ? data.files : [];
}

export async function uploadBlobToDrive(
  accessToken: string,
  blob: Blob,
  fileName: string,
  mimeType: string
): Promise<DriveFileMeta> {
  const boundary = `smart_workspace_boundary_${Date.now()}`;
  const metadata = JSON.stringify({
    name: fileName,
    mimeType
  });

  const encoder = new TextEncoder();
  const part1 = encoder.encode(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
      `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
  );
  const fileBuffer = await blob.arrayBuffer();
  const part2 = new Uint8Array(fileBuffer);
  const part3 = encoder.encode(`\r\n--${boundary}--`);

  const multipartBody = new Blob([part1, part2, part3], {
    type: `multipart/related; boundary=${boundary}`
  });

  const resp = await fetch(
    `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${boundary}`
      },
      body: multipartBody
    }
  );

  if (!resp.ok) {
    await handleDriveError(resp, "Failed to upload file to Google Drive");
  }

  return (await resp.json()) as DriveFileMeta;
}

export async function downloadDriveFileBlob(accessToken: string, fileId: string): Promise<Blob> {
  const resp = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  if (!resp.ok) {
    await handleDriveError(resp, "Failed to download file from Google Drive");
  }

  return await resp.blob();
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const resp = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`
    }
  });

  if (!resp.ok) {
    await handleDriveError(resp, "Failed to delete file from Google Drive");
  }
}
