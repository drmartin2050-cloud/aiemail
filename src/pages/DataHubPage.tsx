/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from "react";
import {
  Bookmark,
  EmailContact,
  Folder,
  Tag,
  AIPrompt,
  ApiToken,
  CategoryType,
  PriorityType
} from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import { useFirebase } from "../contexts/FirebaseContext";
import { trackedFetch } from "../services/telemetry";
import {
  WORKSPACE_TABLE_KEYS,
  WorkspaceTableKey,
  WorkspaceDataset,
  TABLE_LABELS,
  ExportFormat,
  buildExportBlob,
  downloadBlob,
  parseImportedFile,
  parsePastedText,
  formatRowsForClipboard
} from "../services/dataExportImport";
import {
  DriveFileMeta,
  listAppDriveFiles,
  uploadBlobToDrive,
  downloadDriveFileBlob,
  deleteDriveFile
} from "../services/googleDrive";
import {
  Database,
  Download,
  Upload,
  Copy,
  ClipboardPaste,
  Trash2,
  Save,
  Plus,
  RefreshCw,
  FileSpreadsheet,
  FileText,
  FileJson,
  FileType,
  Cloud,
  CheckCircle2,
  AlertTriangle,
  Search,
  Edit3,
  X,
  Check,
  Code2,
  HardDriveUpload,
  RotateCcw,
  ShieldAlert
} from "lucide-react";

interface DataHubPageProps {
  bookmarks: Bookmark[];
  emails: EmailContact[];
  folders: Folder[];
  tags: Tag[];
  prompts: AIPrompt[];
  tokens: ApiToken[];
  onSaveBookmark: (b: any) => Promise<any>;
  onDeleteBookmark: (id: string, permanent?: boolean) => Promise<void>;
  onSaveEmail: (e: any) => Promise<any>;
  onDeleteEmail: (id: string) => Promise<void>;
  onSaveFolder: (f: any) => Promise<any>;
  onDeleteFolder: (id: string) => Promise<void>;
  onSaveTag: (t: any) => Promise<any>;
  onDeleteTag: (id: string) => Promise<void>;
  onSavePrompt: (p: any) => Promise<any>;
  onDeletePrompt: (id: string) => Promise<void>;
  onSaveToken: (t: any) => Promise<any>;
  onDeleteToken: (id: string) => Promise<void>;
  onRefresh: () => Promise<void>;
}

export function DataHubPage({
  bookmarks,
  emails,
  folders,
  tags,
  prompts,
  tokens,
  onSaveBookmark,
  onDeleteBookmark,
  onSaveEmail,
  onDeleteEmail,
  onSaveFolder,
  onDeleteFolder,
  onSaveTag,
  onDeleteTag,
  onSavePrompt,
  onDeletePrompt,
  onSaveToken,
  onDeleteToken,
  onRefresh
}: DataHubPageProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";
  const { user, driveAccessToken, driveConnecting, connectGoogleDrive, clearDriveToken } = useFirebase();

  const effectiveUserId = user?.uid || "default-user";

  const dataset: WorkspaceDataset = {
    bookmarks,
    emails,
    folders,
    tags,
    prompts,
    tokens
  };

  // Active table & filtering
  const [activeTable, setActiveTable] = useState<WorkspaceTableKey>("bookmarks");
  const [exportScope, setExportScope] = useState<"all" | "current">("all");
  const [includeTokensInExport, setIncludeTokensInExport] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Add/Edit record modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Record<string, any>>({});
  const [savingRow, setSavingRow] = useState(false);
  const [confirmDeleteRowId, setConfirmDeleteRowId] = useState<string | null>(null);

  // Paste modal state
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteBusy, setPasteBusy] = useState(false);

  // Upload & Export busy state
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Supabase connection state
  const savedSupabaseToken = tokens.find((t) => t.provider === "supabase" && t.baseUrl);
  const [supabaseUrl, setSupabaseUrl] = useState(savedSupabaseToken?.baseUrl || "");
  const [supabaseKey, setSupabaseKey] = useState(savedSupabaseToken?.tokenValue || "");
  const [supabaseStatus, setSupabaseStatus] = useState<{
    checked: boolean;
    connected: boolean;
    configuredFrom?: string;
    missingTables: string[];
    tables: Record<string, { exists: boolean; count: number; error?: string }>;
    error?: string;
  } | null>(null);
  const [supabaseSelfTest, setSupabaseSelfTest] = useState<{
    ok: boolean;
    checkedAt: string;
    results: Record<
      string,
      { exists: boolean; writeOk: boolean; readOk: boolean; deleteOk: boolean; latencyMs: number; error?: string }
    >;
  } | null>(null);
  const [pullAllUsersSupabase, setPullAllUsersSupabase] = useState(false);
  const [autoMirrorSupabase, setAutoMirrorSupabase] = useState(false);
  const [sqlModalOpen, setSqlModalOpen] = useState(false);
  const [schemaSql, setSchemaSql] = useState("");

  // Google Drive state
  const [driveFiles, setDriveFiles] = useState<DriveFileMeta[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [confirmDeleteDriveFile, setConfirmDeleteDriveFile] = useState<DriveFileMeta | null>(null);

  const notify = (text: string, type: "ok" | "err" = "ok") => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  useEffect(() => {
    if (savedSupabaseToken && !supabaseUrl && !supabaseKey) {
      setSupabaseUrl(savedSupabaseToken.baseUrl || "");
      setSupabaseKey(savedSupabaseToken.tokenValue || "");
    }
  }, [savedSupabaseToken, supabaseUrl, supabaseKey]);

  const buildSupabaseHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (supabaseUrl.trim()) headers["x-supabase-url"] = supabaseUrl.trim();
    if (supabaseKey.trim()) headers["x-supabase-key"] = supabaseKey.trim();
    return headers;
  };

  const parseJsonOrThrow = async (resp: Response, fallbackLabel: string) => {
    const ct = resp.headers.get("content-type") || "";
    if (!ct.includes("application/json")) {
      throw new Error(
        isAr
          ? `نقطة الخادم (${fallbackLabel}) غير نشطة على هذه الاستضافة — تأكد من نشر worker.ts على Cloudflare أو تشغيل خادم Node.js.`
          : `Backend route (${fallbackLabel}) returned non-JSON on this host.`
      );
    }
    return await resp.json();
  };

  const checkSupabaseStatus = useCallback(async () => {
    setBusyAction("sb_status");
    try {
      const resp = await trackedFetch(
        "/api/supabase/status",
        {
          method: "POST",
          headers: buildSupabaseHeaders(),
          body: JSON.stringify({
            userId: effectiveUserId,
            allUsers: pullAllUsersSupabase,
            supabaseUrl: supabaseUrl.trim() || undefined,
            supabaseKey: supabaseKey.trim() || undefined
          })
        },
        "storage"
      );
      const data = await parseJsonOrThrow(resp, "/api/supabase/status");
      setSupabaseStatus({
        checked: true,
        connected: Boolean(data.connected),
        configuredFrom: data.configuredFrom,
        missingTables: Array.isArray(data.missingTables) ? data.missingTables : [],
        tables: data.tables || {},
        error: data.error
      });
      if (data.connected && (!data.missingTables || data.missingTables.length === 0) && !data.error) {
        notify(isAr ? "✅ تم الاتصال بقاعدة بيانات Supabase وجميع الجداول الـ 6 جاهزة!" : "✅ Connected to Supabase & all 6 tables ready!");
      } else if (data.missingTables?.length > 0 && !data.error) {
        notify(
          isAr
            ? `⚠️ الاتصال سليم لكن يوجد ${data.missingTables.length} جدول غير منشأ بعد. شغّل كود SQL في Supabase.`
            : `⚠️ Connected, but ${data.missingTables.length} tables missing. Run the SQL Schema in Supabase.`,
          "err"
        );
      } else if (data.error) {
        notify(data.error, "err");
      }
    } catch (err: any) {
      notify(err?.message || "Supabase check failed", "err");
    } finally {
      setBusyAction(null);
    }
  }, [effectiveUserId, pullAllUsersSupabase, supabaseUrl, supabaseKey, isAr]);

  const handleRunSupabaseSelfTest = async () => {
    setBusyAction("sb_selftest");
    try {
      const resp = await trackedFetch(
        "/api/supabase/self-test",
        {
          method: "POST",
          headers: buildSupabaseHeaders(),
          body: JSON.stringify({
            userId: effectiveUserId,
            supabaseUrl: supabaseUrl.trim() || undefined,
            supabaseKey: supabaseKey.trim() || undefined
          })
        },
        "storage"
      );
      const data = await parseJsonOrThrow(resp, "/api/supabase/self-test");
      if (!resp.ok && !data?.results) {
        throw new Error(data?.error || "Supabase self-test failed");
      }
      setSupabaseSelfTest({
        ok: Boolean(data.ok),
        checkedAt: data.checkedAt || new Date().toISOString(),
        results: data.results || {}
      });
      await checkSupabaseStatus();
      notify(
        data.ok
          ? isAr
            ? "✅ نجح الاختبار العملي بالكامل: الحفظ والقراءة والحذف يعملان على جميع الجداول الـ 6!"
            : "✅ All 6 Supabase tables passed live Write, Read, and Delete tests!"
          : isAr
          ? "⚠️ بعض الجداول لم تجتز اختبار الحفظ أو القراءة — راجع تفاصيل الجدول أدناه."
          : "⚠️ Some Supabase tables failed write/read checks — inspect details below.",
        data.ok ? "ok" : "err"
      );
    } catch (err: any) {
      notify(err?.message || "Supabase self-test failed", "err");
    } finally {
      setBusyAction(null);
    }
  };

  const handleLoadSchemaSql = async () => {
    try {
      const resp = await trackedFetch("/api/supabase/schema-sql", {}, "storage");
      const data = await parseJsonOrThrow(resp, "/api/supabase/schema-sql");
      setSchemaSql(data.sql || "");
      setSqlModalOpen(true);
    } catch (err: any) {
      notify(err?.message || "Failed to load SQL schema", "err");
    }
  };

  const handleSaveSupabaseToVault = async () => {
    if (!supabaseUrl.trim() || !supabaseKey.trim()) {
      notify(isAr ? "أدخل رابط مشروع Supabase والمفتاح أولاً." : "Enter Supabase Project URL and API Key first.", "err");
      return;
    }
    try {
      await onSaveToken({
        id: savedSupabaseToken?.id,
        name: "Supabase Workspace DB",
        provider: "supabase",
        tokenValue: supabaseKey.trim(),
        baseUrl: supabaseUrl.trim(),
        model: "postgres",
        environment: "production",
        isActive: true,
        favorite: true
      });
      notify(isAr ? "تم حفظ بيانات Supabase في خزنة المفاتيح!" : "Saved Supabase credentials to Tokens Vault!");
      await checkSupabaseStatus();
    } catch (err: any) {
      notify(err?.message || "Failed to save Supabase token", "err");
    }
  };

  const handlePushToSupabase = async () => {
    setBusyAction("sb_push");
    try {
      const tablesPayload: Record<string, any[]> =
        exportScope === "current"
          ? { [activeTable]: dataset[activeTable] }
          : {
              bookmarks: dataset.bookmarks,
              emails: dataset.emails,
              folders: dataset.folders,
              tags: dataset.tags,
              prompts: dataset.prompts,
              tokens: includeTokensInExport ? dataset.tokens : []
            };

      const resp = await trackedFetch(
        "/api/supabase/push",
        {
          method: "POST",
          headers: buildSupabaseHeaders(),
          body: JSON.stringify({
            userId: effectiveUserId,
            supabaseUrl: supabaseUrl.trim() || undefined,
            supabaseKey: supabaseKey.trim() || undefined,
            tables: tablesPayload
          })
        },
        "storage"
      );
      const data = await parseJsonOrThrow(resp, "/api/supabase/push");
      if (!resp.ok || !data.ok) {
        const firstErr = data.error || Object.values(data.errors || {})[0] || "Push failed";
        throw new Error(String(firstErr));
      }
      const totalPushed = Object.values(data.counts || {}).reduce((acc: number, n: any) => acc + Number(n || 0), 0);
      notify(
        isAr
          ? `✅ تم رفع وحفظ ${totalPushed} سجل في قاعدة بيانات Supabase بنجاح!`
          : `✅ Pushed ${totalPushed} records to Supabase PostgreSQL!`
      );
      await checkSupabaseStatus();
    } catch (err: any) {
      notify(err?.message || "Push to Supabase failed", "err");
    } finally {
      setBusyAction(null);
    }
  };

  const ingestImportedTables = async (tablesMap: Partial<Record<WorkspaceTableKey, any[]>>) => {
    let importedCount = 0;
    if (Array.isArray(tablesMap.folders)) {
      for (const row of tablesMap.folders) {
        await onSaveFolder(row);
        importedCount++;
      }
    }
    if (Array.isArray(tablesMap.tags)) {
      for (const row of tablesMap.tags) {
        await onSaveTag(row);
        importedCount++;
      }
    }
    if (Array.isArray(tablesMap.bookmarks)) {
      for (const row of tablesMap.bookmarks) {
        await onSaveBookmark(row);
        importedCount++;
      }
    }
    if (Array.isArray(tablesMap.emails)) {
      for (const row of tablesMap.emails) {
        await onSaveEmail(row);
        importedCount++;
      }
    }
    if (Array.isArray(tablesMap.prompts)) {
      for (const row of tablesMap.prompts) {
        await onSavePrompt(row);
        importedCount++;
      }
    }
    if (Array.isArray(tablesMap.tokens)) {
      for (const row of tablesMap.tokens) {
        await onSaveToken(row);
        importedCount++;
      }
    }
    await onRefresh();
    return importedCount;
  };

  const handlePullFromSupabase = async () => {
    setBusyAction("sb_pull");
    try {
      const tableNames = exportScope === "current" ? [activeTable] : [...WORKSPACE_TABLE_KEYS];
      const resp = await trackedFetch(
        "/api/supabase/pull",
        {
          method: "POST",
          headers: buildSupabaseHeaders(),
          body: JSON.stringify({
            userId: effectiveUserId,
            allUsers: pullAllUsersSupabase,
            supabaseUrl: supabaseUrl.trim() || undefined,
            supabaseKey: supabaseKey.trim() || undefined,
            tableNames
          })
        },
        "storage"
      );
      const data = await parseJsonOrThrow(resp, "/api/supabase/pull");
      if (!resp.ok || !data.ok) {
        const firstErr = data.error || Object.values(data.errors || {})[0] || "Pull failed";
        throw new Error(String(firstErr));
      }
      const count = await ingestImportedTables(data.tables || {});
      notify(
        isAr
          ? `✅ تم سحب واستعادة ${count} سجل من Supabase إلى مساحة العمل!`
          : `✅ Pulled and restored ${count} records from Supabase!`
      );
    } catch (err: any) {
      notify(err?.message || "Pull from Supabase failed", "err");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadDirectlyFromSupabase = async (format: ExportFormat) => {
    setBusyAction(`sb_dl_${format}`);
    try {
      const tableNames = exportScope === "current" ? [activeTable] : [...WORKSPACE_TABLE_KEYS];
      const resp = await trackedFetch(
        "/api/supabase/pull",
        {
          method: "POST",
          headers: buildSupabaseHeaders(),
          body: JSON.stringify({
            userId: effectiveUserId,
            allUsers: pullAllUsersSupabase,
            supabaseUrl: supabaseUrl.trim() || undefined,
            supabaseKey: supabaseKey.trim() || undefined,
            tableNames
          })
        },
        "storage"
      );
      const data = await parseJsonOrThrow(resp, "/api/supabase/pull");
      if (!resp.ok || !data.ok) {
        const firstErr = data.error || Object.values(data.errors || {})[0] || "Failed to fetch tables from Supabase";
        throw new Error(String(firstErr));
      }
      const pulled = data.tables || {};
      const sbDataset: WorkspaceDataset = {
        bookmarks: Array.isArray(pulled.bookmarks) ? pulled.bookmarks : [],
        emails: Array.isArray(pulled.emails) ? pulled.emails : [],
        folders: Array.isArray(pulled.folders) ? pulled.folders : [],
        tags: Array.isArray(pulled.tags) ? pulled.tags : [],
        prompts: Array.isArray(pulled.prompts) ? pulled.prompts : [],
        tokens: Array.isArray(pulled.tokens) ? pulled.tokens : []
      };
      const totalPulled = WORKSPACE_TABLE_KEYS.reduce((acc, k) => acc + sbDataset[k].length, 0);
      const { blob, fileName } = await buildExportBlob(sbDataset, format, {
        singleTable: exportScope === "current" ? activeTable : undefined,
        language,
        includeTokens: includeTokensInExport
      });
      const taggedName = fileName.replace(/^smart-workspace-/, "supabase-export-");
      downloadBlob(blob, taggedName);
      notify(
        isAr
          ? `✅ تم سحب (${totalPulled}) سجل من Supabase وتنزيل الملف: ${taggedName}`
          : `✅ Downloaded ${taggedName} directly from Supabase (${totalPulled} records)!`
      );
    } catch (err: any) {
      notify(err?.message || "Direct Supabase file download failed", "err");
    } finally {
      setBusyAction(null);
    }
  };

  // Export & Download
  const handleDownloadExport = async (format: ExportFormat) => {
    setBusyAction(`dl_${format}`);
    try {
      const { blob, fileName } = await buildExportBlob(dataset, format, {
        singleTable: exportScope === "current" ? activeTable : undefined,
        language,
        includeTokens: includeTokensInExport
      });
      downloadBlob(blob, fileName);
      notify(
        isAr
          ? `✅ تم تحويل وتنزيل الملف: ${fileName}`
          : `✅ Exported & downloaded: ${fileName}`
      );
    } catch (err: any) {
      notify(err?.message || "Export failed", "err");
    } finally {
      setBusyAction(null);
    }
  };

  // Google Drive integration
  const refreshDriveFiles = useCallback(
    async (overrideToken?: string) => {
      const token = overrideToken || driveAccessToken;
      if (!token) return;
      setDriveLoading(true);
      try {
        const files = await listAppDriveFiles(token);
        setDriveFiles(files);
      } catch (err: any) {
        if (err?.code === "DRIVE_UNAUTHORIZED") {
          clearDriveToken();
          notify(isAr ? "انتهت صلاحية جلسة Google Drive، أعد الربط." : "Google Drive session expired. Reconnect.", "err");
        } else {
          notify(err?.message || "Failed to list Google Drive files", "err");
        }
      } finally {
        setDriveLoading(false);
      }
    },
    [driveAccessToken, clearDriveToken, isAr]
  );

  useEffect(() => {
    if (driveAccessToken) {
      refreshDriveFiles(driveAccessToken);
    } else {
      setDriveFiles([]);
    }
  }, [driveAccessToken, refreshDriveFiles]);

  const handleConnectDriveClick = async () => {
    try {
      const token = await connectGoogleDrive();
      if (token) {
        notify(isAr ? "✅ تم ربط Google Drive بنجاح!" : "✅ Connected to Google Drive!");
        await refreshDriveFiles(token);
      } else {
        notify(isAr ? "تعذر الحصول على تصريح Google Drive." : "Could not obtain Google Drive access token.", "err");
      }
    } catch (err: any) {
      notify(err?.message || "Google Drive authorization cancelled or failed.", "err");
    }
  };

  const handleSaveExportToDrive = async (format: ExportFormat) => {
    let token = driveAccessToken;
    if (!token) {
      token = await connectGoogleDrive().catch(() => null);
      if (!token) {
        notify(isAr ? "يرجى ربط حساب Google Drive أولاً." : "Please connect Google Drive first.", "err");
        return;
      }
    }
    setBusyAction(`drive_${format}`);
    try {
      const { blob, fileName, mimeType } = await buildExportBlob(dataset, format, {
        singleTable: exportScope === "current" ? activeTable : undefined,
        language,
        includeTokens: includeTokensInExport
      });
      await uploadBlobToDrive(token, blob, fileName, mimeType);
      notify(isAr ? `☁️ تم حفظ "${fileName}" على Google Drive!` : `☁️ Saved "${fileName}" to Google Drive!`);
      await refreshDriveFiles(token);
    } catch (err: any) {
      notify(err?.message || "Upload to Google Drive failed", "err");
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadLocalFileToDrive = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    let token = driveAccessToken;
    if (!token) {
      token = await connectGoogleDrive().catch(() => null);
      if (!token) return;
    }
    setBusyAction("drive_upload_local");
    try {
      await uploadBlobToDrive(
        token,
        file,
        file.name,
        file.type || "application/octet-stream"
      );
      notify(isAr ? `☁️ تم رفع "${file.name}" إلى Google Drive!` : `☁️ Uploaded "${file.name}" to Google Drive!`);
      await refreshDriveFiles(token);
    } catch (err: any) {
      notify(err?.message || "Drive upload failed", "err");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadFromDrive = async (file: DriveFileMeta) => {
    if (!driveAccessToken) return;
    setBusyAction(`drive_dl_${file.id}`);
    try {
      const blob = await downloadDriveFileBlob(driveAccessToken, file.id);
      downloadBlob(blob, file.name);
      notify(isAr ? `تم تنزيل "${file.name}" بنجاح.` : `Downloaded "${file.name}".`);
    } catch (err: any) {
      notify(err?.message || "Download from Drive failed", "err");
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestoreFromDrive = async (file: DriveFileMeta) => {
    if (!driveAccessToken) return;
    setBusyAction(`drive_restore_${file.id}`);
    try {
      const blob = await downloadDriveFileBlob(driveAccessToken, file.id);
      const fileObj = new File([blob], file.name, { type: file.mimeType });
      const parsed = await parseImportedFile(fileObj, activeTable);
      if (parsed.totalRows === 0) {
        notify(isAr ? "لم يتم العثور على صفوف صالحة داخل هذا الملف." : "No valid workspace rows found in this file.", "err");
        return;
      }
      const count = await ingestImportedTables(parsed.tables);
      notify(
        isAr
          ? `✅ تم استرجاع ${count} سجل من "${file.name}" على Google Drive!`
          : `✅ Restored ${count} records from Drive file "${file.name}"!`
      );
    } catch (err: any) {
      notify(err?.message || "Restore from Drive failed (JSON/CSV/XLSX supported)", "err");
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmDeleteFromDrive = async () => {
    if (!driveAccessToken || !confirmDeleteDriveFile) return;
    const target = confirmDeleteDriveFile;
    setBusyAction(`drive_del_${target.id}`);
    try {
      await deleteDriveFile(driveAccessToken, target.id);
      setConfirmDeleteDriveFile(null);
      notify(isAr ? `🗑️ تم حذف "${target.name}" من Google Drive.` : `🗑️ Deleted "${target.name}" from Google Drive.`);
      await refreshDriveFiles(driveAccessToken);
    } catch (err: any) {
      notify(err?.message || "Failed to delete file from Drive", "err");
    } finally {
      setBusyAction(null);
    }
  };

  // Local Upload / Import (Excel, CSV, JSON)
  const processUploadedFile = async (file: File) => {
    setBusyAction("upload_local");
    try {
      const parsed = await parseImportedFile(file, activeTable);
      if (parsed.totalRows === 0) {
        notify(isAr ? "الملف فارغ أو لا يحتوي على أعمدة متوافقة." : "No compatible rows found in uploaded file.", "err");
        return;
      }
      const count = await ingestImportedTables(parsed.tables);
      notify(
        isAr
          ? `✅ تم استيراد وحفظ ${count} سجل من ملف (${parsed.detectedFormat})!`
          : `✅ Imported & saved ${count} records from ${parsed.detectedFormat}!`
      );
    } catch (err: any) {
      notify(err?.message || "File import failed", "err");
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) await processUploadedFile(file);
  };

  const handleDropFile = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) await processUploadedFile(file);
  };

  // Copy & Paste
  const handleCopyRows = async (rows: any[], fmt: "json" | "csv" | "tsv", label?: string) => {
    try {
      const text = formatRowsForClipboard(rows, fmt, activeTable);
      await navigator.clipboard.writeText(text);
      notify(
        isAr
          ? `📋 تم نسخ ${label || rows.length + " سجل"} بصيغة ${fmt.toUpperCase()}!`
          : `📋 Copied ${label || rows.length + " rows"} as ${fmt.toUpperCase()}!`
      );
    } catch {
      notify(isAr ? "تعذر الوصول إلى الحافظة." : "Clipboard access denied.", "err");
    }
  };

  const handlePasteFromClipboardButton = async () => {
    setPasteOpen(true);
    try {
      const clip = await navigator.clipboard.readText();
      if (clip && !pasteText) {
        setPasteText(clip);
      }
    } catch {
      // Clipboard read permission may require user manual Ctrl+V inside textarea
    }
  };

  const handleImportPasted = async () => {
    if (!pasteText.trim()) return;
    setPasteBusy(true);
    try {
      const parsed = parsePastedText(pasteText, activeTable);
      if (parsed.totalRows === 0) {
        notify(
          isAr
            ? "تعذر تحليل النص الملصق. تأكد من لصق JSON أو CSV أو جدول Excel (TSV) أو قائمة روابط/إيميلات."
            : "Could not parse pasted text. Paste JSON, CSV, Excel TSV, or URLs/emails.",
          "err"
        );
        return;
      }
      const count = await ingestImportedTables(parsed.tables);
      setPasteOpen(false);
      setPasteText("");
      notify(
        isAr
          ? `✅ تم لصق وحفظ ${count} سجل (${parsed.detectedFormat})!`
          : `✅ Pasted & saved ${count} records (${parsed.detectedFormat})!`
      );
    } catch (err: any) {
      notify(err?.message || "Paste import failed", "err");
    } finally {
      setPasteBusy(false);
    }
  };

  // CRUD for all 6 tables
  const openCreateModal = () => {
    setEditingRowId(null);
    if (activeTable === "bookmarks") {
      setFormState({ title: "", url: "https://", category: CategoryType.TECH, description: "", tags: "", favorite: false });
    } else if (activeTable === "emails") {
      setFormState({ email: "", name: "", company: "", category: CategoryType.WORK, priority: PriorityType.MEDIUM, notes: "", favorite: false });
    } else if (activeTable === "folders") {
      setFormState({ name: "", type: "all" });
    } else if (activeTable === "tags") {
      setFormState({ name: "", color: "#6366f1" });
    } else if (activeTable === "prompts") {
      setFormState({ titleAr: "", titleEn: "", targetProvider: "groq", categoryAr: "عام", categoryEn: "General", promptText: "" });
    } else {
      setFormState({ name: "", provider: "custom", tokenValue: "", baseUrl: "", model: "", environment: "production", notes: "", isActive: false });
    }
    setEditorOpen(true);
  };

  const openEditModal = (row: Record<string, any>) => {
    setEditingRowId(row.id);
    setFormState({
      ...row,
      tags: Array.isArray(row.tags) ? row.tags.join(", ") : row.tags || ""
    });
    setEditorOpen(true);
  };

  const saveSingleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRow(true);
    try {
      let saved: any = null;
      const parseTags = (raw: any) =>
        typeof raw === "string"
          ? raw.split(/[|,]/).map((s) => s.trim()).filter(Boolean)
          : Array.isArray(raw)
          ? raw
          : [];

      if (activeTable === "bookmarks") {
        saved = await onSaveBookmark({
          ...(editingRowId ? { id: editingRowId } : {}),
          title: formState.title || formState.url,
          url: formState.url,
          description: formState.description || "",
          category: formState.category || CategoryType.OTHER,
          tags: parseTags(formState.tags),
          favorite: Boolean(formState.favorite),
          isBroken: Boolean(formState.isBroken),
          userId: effectiveUserId
        });
      } else if (activeTable === "emails") {
        const emailStr = String(formState.email || "").trim();
        saved = await onSaveEmail({
          ...(editingRowId ? { id: editingRowId } : {}),
          email: emailStr,
          name: formState.name || undefined,
          company: formState.company || undefined,
          domain: emailStr.split("@")[1]?.toLowerCase() || "example.com",
          category: formState.category || CategoryType.WORK,
          priority: formState.priority || PriorityType.MEDIUM,
          tags: parseTags(formState.tags),
          notes: formState.notes || undefined,
          favorite: Boolean(formState.favorite),
          communicationCount: Number(formState.communicationCount || 0),
          verified: Boolean(formState.verified),
          isDisposable: Boolean(formState.isDisposable),
          userId: effectiveUserId
        });
      } else if (activeTable === "folders") {
        saved = await onSaveFolder({
          ...(editingRowId ? { id: editingRowId } : {}),
          name: formState.name,
          parentId: formState.parentId ?? null,
          type: formState.type || "all"
        });
      } else if (activeTable === "tags") {
        saved = await onSaveTag({
          ...(editingRowId ? { id: editingRowId } : {}),
          name: formState.name,
          color: formState.color || "#6366f1"
        });
      } else if (activeTable === "prompts") {
        saved = await onSavePrompt({
          ...(editingRowId ? { id: editingRowId } : {}),
          titleAr: formState.titleAr || formState.titleEn,
          titleEn: formState.titleEn || formState.titleAr,
          targetProvider: formState.targetProvider || "groq",
          categoryAr: formState.categoryAr || "عام",
          categoryEn: formState.categoryEn || "General",
          promptText: formState.promptText
        });
      } else {
        saved = await onSaveToken({
          ...(editingRowId ? { id: editingRowId } : {}),
          name: formState.name,
          provider: formState.provider || "custom",
          tokenValue: formState.tokenValue,
          baseUrl: formState.baseUrl || undefined,
          model: formState.model || undefined,
          environment: formState.environment || "production",
          notes: formState.notes || undefined,
          isActive: Boolean(formState.isActive),
          favorite: Boolean(formState.favorite)
        });
      }

      if (autoMirrorSupabase && saved) {
        await trackedFetch(
          "/api/supabase/save-row",
          {
            method: "POST",
            headers: buildSupabaseHeaders(),
            body: JSON.stringify({
              userId: effectiveUserId,
              supabaseUrl: supabaseUrl.trim() || undefined,
              supabaseKey: supabaseKey.trim() || undefined,
              table: activeTable,
              row: saved
            })
          },
          "storage"
        );
      }

      setEditorOpen(false);
      notify(isAr ? "✅ تم حفظ السجل بنجاح!" : "✅ Record saved successfully!");
    } catch (err: any) {
      notify(err?.message || "Failed to save record", "err");
    } finally {
      setSavingRow(false);
    }
  };

  const deleteSingleRecord = async (id: string) => {
    try {
      if (activeTable === "bookmarks") await onDeleteBookmark(id, false);
      else if (activeTable === "emails") await onDeleteEmail(id);
      else if (activeTable === "folders") await onDeleteFolder(id);
      else if (activeTable === "tags") await onDeleteTag(id);
      else if (activeTable === "prompts") await onDeletePrompt(id);
      else await onDeleteToken(id);

      if (autoMirrorSupabase) {
        await trackedFetch(
          "/api/supabase/delete-row",
          {
            method: "POST",
            headers: buildSupabaseHeaders(),
            body: JSON.stringify({
              userId: effectiveUserId,
              supabaseUrl: supabaseUrl.trim() || undefined,
              supabaseKey: supabaseKey.trim() || undefined,
              table: activeTable,
              id
            })
          },
          "storage"
        );
      }
      setConfirmDeleteRowId(null);
      notify(isAr ? "🗑️ تم حذف السجل بنجاح." : "🗑️ Record deleted.");
    } catch (err: any) {
      notify(err?.message || "Failed to delete record", "err");
    }
  };

  const activeRows = dataset[activeTable] || [];
  const filteredRows = activeRows.filter((row) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return JSON.stringify(row).toLowerCase().includes(q);
  });

  const totalWorkspaceRows = WORKSPACE_TABLE_KEYS.reduce((acc, k) => acc + dataset[k].length, 0);

  return (
    <div className="space-y-6 pb-12" id="data_hub_page_root">
      {/* Floating Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 left-6 z-50 px-4 py-3 rounded-2xl text-xs font-sans font-semibold shadow-2xl border flex items-center gap-2 max-w-md ${
            toast.type === "ok"
              ? "bg-slate-900 border-emerald-500/40 text-white"
              : "bg-rose-950 border-rose-500/50 text-rose-100"
          }`}
        >
          {toast.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* Hero Header */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-emerald-950/70 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-xs font-bold text-emerald-300">
            <Database className="w-3.5 h-3.5" />
            <span>
              {isAr
                ? "مركز قواعد البيانات • Supabase • التصدير • Google Drive"
                : "Database Studio • Supabase • Multi-Export • Google Drive"}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold font-sans tracking-tight">
            {isAr
              ? "إدارة الجداول، التصدير (Excel / PDF / CSV / JSON) والمزامنة السحابية"
              : "All-Tables Studio, Export Converter & Cloud Drive Sync"}
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed font-sans">
            {isAr
              ? "احفظ وزامن جميع جداولك الستة مع Supabase PostgreSQL، وحوّل البيانات إلى Excel أو PDF أو CSV أو JSON مع دعم التحميل، الرفع، النسخ، اللصق، الحذف، والحفظ والاسترجاع من Google Drive."
              : "Sync all 6 workspace tables with Supabase PostgreSQL, convert to Excel/PDF/CSV/JSON, Download/Upload/Save/Delete/Copy/Paste records, and store or restore backups directly on Google Drive."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-center">
            <div className="text-[10px] text-slate-300">{isAr ? "إجمالي السجلات" : "Total Records"}</div>
            <div className="text-xl font-extrabold font-mono">{totalWorkspaceRows}</div>
          </div>
          <div className="px-4 py-2.5 rounded-2xl bg-white/10 border border-white/15 text-center">
            <div className="text-[10px] text-slate-300">{isAr ? "عدد الجداول" : "Tables"}</div>
            <div className="text-xl font-extrabold font-mono">6</div>
          </div>
        </div>
      </div>

      {/* SECTION 1: MULTI-FORMAT EXPORT & IMPORT + GOOGLE DRIVE BACKUP */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Export / Convert / Upload Card */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <FileSpreadsheet className="w-4.5 h-4.5 text-emerald-600" />
              <span>{isAr ? "تحويل وتصدير واستيراد الجداول" : "Convert, Download & Upload Data"}</span>
            </h2>

            <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-gray-800 p-1 rounded-xl text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setExportScope("all")}
                className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                  exportScope === "all"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-gray-600 dark:text-gray-300"
                }`}
              >
                {isAr ? "كل الجداول (6)" : "All 6 Tables"}
              </button>
              <button
                type="button"
                onClick={() => setExportScope("current")}
                className={`px-3 py-1 rounded-lg cursor-pointer transition ${
                  exportScope === "current"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-gray-600 dark:text-gray-300"
                }`}
              >
                {isAr ? `الجدول الحالي (${TABLE_LABELS[activeTable].ar})` : `Current (${TABLE_LABELS[activeTable].en})`}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeTokensInExport}
              onChange={(e) => setIncludeTokensInExport(e.target.checked)}
              className="w-4 h-4 rounded text-indigo-600"
            />
            <span>
              {isAr
                ? "تضمين جدول التوكينات ومفاتيح API في التصدير والمزامنة"
                : "Include API Tokens table in exports and sync"}
            </span>
          </label>

          {/* 4 Format Download Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              id="btn_export_excel"
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleDownloadExport("xlsx")}
              className="p-3 rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100/80 text-emerald-800 dark:text-emerald-300 flex flex-col items-center gap-1.5 cursor-pointer transition"
            >
              <FileSpreadsheet className="w-5 h-5" />
              <span className="text-xs font-extrabold">Excel (.xlsx)</span>
              <span className="text-[10px] opacity-75">{isAr ? "تحميل مباشر" : "Download"}</span>
            </button>

            <button
              id="btn_export_pdf"
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleDownloadExport("pdf")}
              className="p-3 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100/80 text-rose-800 dark:text-rose-300 flex flex-col items-center gap-1.5 cursor-pointer transition"
            >
              <FileText className="w-5 h-5" />
              <span className="text-xs font-extrabold">PDF (.pdf)</span>
              <span className="text-[10px] opacity-75">{isAr ? "عربي + إنجليزي" : "Print Ready"}</span>
            </button>

            <button
              id="btn_export_csv"
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleDownloadExport("csv")}
              className="p-3 rounded-2xl border border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-sky-950/30 hover:bg-sky-100/80 text-sky-800 dark:text-sky-300 flex flex-col items-center gap-1.5 cursor-pointer transition"
            >
              <FileType className="w-5 h-5" />
              <span className="text-xs font-extrabold">CSV (.csv)</span>
              <span className="text-[10px] opacity-75">UTF-8 BOM</span>
            </button>

            <button
              id="btn_export_json"
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleDownloadExport("json")}
              className="p-3 rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/30 hover:bg-indigo-100/80 text-indigo-800 dark:text-indigo-300 flex flex-col items-center gap-1.5 cursor-pointer transition"
            >
              <FileJson className="w-5 h-5" />
              <span className="text-xs font-extrabold">JSON (.json)</span>
              <span className="text-[10px] opacity-75">{isAr ? "نسخة كاملة" : "Structured"}</span>
            </button>
          </div>

          {/* Drag & Drop / Upload File Area */}
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDropFile}
            className={`relative border-2 border-dashed rounded-2xl p-5 text-center transition ${
              dragActive
                ? "border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/30"
                : "border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-950/40"
            }`}
          >
            <input
              id="input_data_hub_upload"
              type="file"
              accept=".xlsx,.xls,.ods,.csv,.tsv,.txt,.eml,.vcf,.json"
              onChange={handleUploadInputChange}
              className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
            />
            <div className="flex flex-col items-center gap-1.5 pointer-events-none">
              <Upload className="w-6 h-6 text-indigo-500" />
              <div className="text-xs font-extrabold text-gray-800 dark:text-gray-200">
                {busyAction === "upload_local"
                  ? isAr
                    ? "جاري قراءة وحفظ البيانات..."
                    : "Importing records..."
                  : isAr
                  ? "ارفع أو اسحب ملف Excel أو CSV أو JSON لاستيراده وحفظه في الجداول"
                  : "Upload or Drop Excel (.xlsx), CSV, or JSON to restore into workspace"}
              </div>
              <div className="text-[11px] text-gray-400">
                {isAr ? "يدعم استعادة جميع الجداول الستة تلقائياً" : "Automatically routes rows into all 6 tables"}
              </div>
            </div>
          </div>
        </div>

        {/* Google Drive Backup & Cloud Storage Card */}
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                  <Cloud className="w-4.5 h-4.5 text-blue-600" />
                  <span>{isAr ? "التخزين السحابي Google Drive" : "Google Drive Cloud Storage"}</span>
                </h2>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                  {isAr
                    ? "احفظ ملفاتك على Drive أو استرجعها، نزلها، أو احذفها بأمان."
                    : "Save backups directly to Drive, list, download, restore, or delete."}
                </p>
              </div>

              {!driveAccessToken ? (
                <button
                  id="btn_connect_google_drive"
                  type="button"
                  disabled={driveConnecting}
                  onClick={handleConnectDriveClick}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-gray-50 text-[#1f1f1f] border border-[#747775] text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer transition"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
                  </svg>
                  <span>
                    {driveConnecting
                      ? isAr
                        ? "جاري الربط..."
                        : "Connecting..."
                      : isAr
                      ? "ربط Google Drive"
                      : "Sign in & Connect Drive"}
                  </span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                    {isAr ? "متصل بـ Drive" : "Drive Connected"}
                  </span>
                  <button
                    type="button"
                    onClick={() => refreshDriveFiles()}
                    disabled={driveLoading}
                    className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                    title={isAr ? "تحديث قائمة الملفات" : "Refresh Drive files"}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${driveLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>
              )}
            </div>

            {/* Direct Save to Drive buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {(["xlsx", "pdf", "csv", "json"] as ExportFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleSaveExportToDrive(fmt)}
                  className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/30 dark:hover:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <HardDriveUpload className="w-3.5 h-3.5" />
                  <span>{isAr ? `حفظ ${fmt.toUpperCase()} على Drive` : `Save ${fmt.toUpperCase()} to Drive`}</span>
                </button>
              ))}

              <label className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition">
                <Upload className="w-3.5 h-3.5" />
                <span>{isAr ? "رفع ملف لـ Drive" : "Upload File"}</span>
                <input type="file" onChange={handleUploadLocalFileToDrive} className="hidden" />
              </label>
            </div>

            {/* Drive File List */}
            <div className="border border-gray-100 dark:border-gray-800 rounded-2xl overflow-hidden bg-gray-50/50 dark:bg-gray-950/40 max-h-56 overflow-y-auto">
              {!driveAccessToken ? (
                <div className="p-6 text-center text-xs text-gray-400">
                  {isAr
                    ? "اضغط على زر «ربط Google Drive» أعلاه لعرض ملفات النسخ الاحتياطي أو حفظ ملف جديد."
                    : "Click «Sign in & Connect Drive» above to view, restore, or upload backup files."}
                </div>
              ) : driveLoading && driveFiles.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-400">
                  {isAr ? "جاري تحميل ملفات Google Drive..." : "Loading Google Drive files..."}
                </div>
              ) : driveFiles.length === 0 ? (
                <div className="p-6 text-center text-xs text-gray-400">
                  {isAr
                    ? "لا توجد ملفات محفوظة من هذا التطبيق على Drive بعد."
                    : "No files saved by this workspace on Google Drive yet."}
                </div>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-gray-800">
                  {driveFiles.map((file) => (
                    <div
                      key={file.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-white dark:hover:bg-gray-900 transition text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-gray-800 dark:text-gray-200 truncate" dir="ltr">
                          {file.name}
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono">
                          {file.modifiedTime ? new Date(file.modifiedTime).toLocaleString() : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDownloadFromDrive(file)}
                          disabled={busyAction !== null}
                          className="p-1.5 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                          title={isAr ? "تنزيل للجهاز" : "Download"}
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRestoreFromDrive(file)}
                          disabled={busyAction !== null}
                          className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          title={isAr ? "استرجاع للجداول" : "Restore into Workspace"}
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{isAr ? "استرجاع" : "Load"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDriveFile(file)}
                          disabled={busyAction !== null}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          title={isAr ? "حذف من Drive" : "Delete from Drive"}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: SUPABASE POSTGRESQL CLOUD DATABASE SYNC */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Database className="w-4.5 h-4.5 text-emerald-600" />
              <span>{isAr ? "قاعدة بيانات Supabase (PostgreSQL)" : "Supabase PostgreSQL Cloud Database"}</span>
            </h2>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
              {isAr
                ? "ادخل رابط مشروع Supabase والمفتاح (أو فعّل متغيرات الخادم) لرفع واسترجاع ومزامنة جميع الجداول الستة لحظياً."
                : "Connect your Supabase project URL and API key (or server env) to push, pull, and live-sync all 6 tables."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSchemaSql}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-indigo-500" />
              <span>{isAr ? "عرض/نسخ كود SQL للجداول" : "View & Copy SQL Schema"}</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={checkSupabaseStatus}
              className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busyAction === "sb_status" ? "animate-spin" : ""}`} />
              <span>{isAr ? "فحص الاتصال والجداول" : "Test & Inspect Tables"}</span>
            </button>
            <button
              id="btn_supabase_self_test"
              type="button"
              disabled={busyAction !== null}
              onClick={handleRunSupabaseSelfTest}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <CheckCircle2 className={`w-3.5 h-3.5 ${busyAction === "sb_selftest" ? "animate-spin" : ""}`} />
              <span>{isAr ? "اختبار الحفظ والقراءة والحذف" : "Run Live Write/Read/Delete Test"}</span>
            </button>
          </div>
        </div>

        {/* Credentials Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="space-y-1">
            <label className="font-bold text-gray-700 dark:text-gray-300 block">Supabase Project URL</label>
            <input
              type="url"
              dir="ltr"
              value={supabaseUrl}
              onChange={(e) => setSupabaseUrl(e.target.value)}
              placeholder="https://your-project.supabase.co"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 font-mono text-gray-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="font-bold text-gray-700 dark:text-gray-300 block">Supabase API Key (anon / service_role)</label>
            <input
              type="password"
              dir="ltr"
              value={supabaseKey}
              onChange={(e) => setSupabaseKey(e.target.value)}
              placeholder="eyJhbGciOi..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 font-mono text-gray-900 dark:text-white"
            />
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={handleSaveSupabaseToVault}
              className="px-3.5 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isAr ? "حفظ في الخزنة" : "Save to Vault"}</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePushToSupabase}
              className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isAr ? "رفع كل الجداول" : "Push All"}</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePullFromSupabase}
              className="flex-1 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isAr ? "سحب واستعادة" : "Pull All"}</span>
            </button>
          </div>
        </div>

        {/* Direct File Download Directly From Supabase Database */}
        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-gray-950/60 border border-gray-200/80 dark:border-gray-800 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2">
            <Download className="w-4 h-4 text-indigo-600" />
            <span>{isAr ? "تنزيل ملف مباشرة من جداول Supabase:" : "Download File Directly From Supabase:"}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(["xlsx", "pdf", "csv", "json"] as ExportFormat[]).map((fmt) => (
              <button
                key={fmt}
                id={`btn_sb_direct_dl_${fmt}`}
                type="button"
                disabled={busyAction !== null}
                onClick={() => handleDownloadDirectlyFromSupabase(fmt)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-indigo-400 text-xs font-extrabold text-gray-800 dark:text-gray-200 cursor-pointer transition flex items-center gap-1"
              >
                <Download className="w-3 h-3 text-emerald-600" />
                <span>{fmt.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoMirrorSupabase}
                onChange={(e) => setAutoMirrorSupabase(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-600"
              />
              <span>
                {isAr
                  ? "مزامنة فورية عند كل حفظ أو حذف بالجدول"
                  : "Auto-sync Save & Delete with Supabase"}
              </span>
            </label>

            <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={pullAllUsersSupabase}
                onChange={(e) => setPullAllUsersSupabase(e.target.checked)}
                className="w-4 h-4 rounded text-indigo-600"
              />
              <span>
                {isAr
                  ? "جلب كل السجلات بالمشروع (تجاهل فلتر user_id)"
                  : "Fetch all project rows (ignore user_id filter)"}
              </span>
            </label>
          </div>

          {supabaseStatus && (
            <div className="flex flex-wrap items-center gap-1.5">
              {WORKSPACE_TABLE_KEYS.map((tbl) => {
                const st = supabaseStatus.tables?.[tbl];
                const ok = st?.exists && !st?.error;
                return (
                  <span
                    key={tbl}
                    title={st?.error || ""}
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono font-bold border ${
                      ok
                        ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300"
                        : "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    {tbl}: {ok ? `${st.count} rows` : st?.exists ? "err" : isAr ? "غير منشأ" : "missing"}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* Live Write/Read/Delete Verification Report */}
        {supabaseSelfTest && (
          <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-extrabold">
                {supabaseSelfTest.ok
                  ? isAr
                    ? "✅ تقرير الفحص العملي: جميع الجداول الـ 6 تعمل بكفاءة (حفظ + قراءة + حذف)"
                    : "✅ Live Self-Test Passed: All 6 tables verified (Write + Read + Delete)"
                  : isAr
                  ? "⚠️ تقرير الفحص العملي: يرجى مراجعة الجداول غير المكتملة"
                  : "⚠️ Live Self-Test Report: Some tables returned errors"}
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                {new Date(supabaseSelfTest.checkedAt).toLocaleTimeString()}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {WORKSPACE_TABLE_KEYS.map((tbl) => {
                const r = supabaseSelfTest.results?.[tbl];
                if (!r) return null;
                const passed = r.exists && r.writeOk && r.readOk && r.deleteOk;
                return (
                  <div
                    key={tbl}
                    className={`p-3 rounded-xl border ${
                      passed
                        ? "bg-emerald-950/40 border-emerald-500/40"
                        : "bg-rose-950/40 border-rose-500/40"
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono font-bold">
                      <span>{tbl}</span>
                      <span className="text-[10px] text-slate-300">{r.latencyMs}ms</span>
                    </div>
                    <div className="text-[11px] mt-1 font-mono text-slate-200">
                      {passed
                        ? isAr
                          ? "حفظ ✓ | قراءة ✓ | حذف ✓"
                          : "Write ✓ | Read ✓ | Delete ✓"
                        : r.error || (isAr ? "فشل الاختبار" : "Check failed")}
                    </div>
                  </div>
                );
              })}
            </div>
            {!supabaseSelfTest.ok &&
              Object.values(supabaseSelfTest.results || {}).some((r) =>
                /permission denied/i.test(r?.error || "")
              ) && (
                <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-amber-200">
                    {isAr
                      ? "سبب الخطأ: صلاحيات GRANT ناقصة لدور anon في Supabase. انسخ أمر الإصلاح وشغّله في SQL Editor ثم أعد الاختبار:"
                      : "Cause: Missing PostgreSQL GRANT permissions for anon/authenticated. Run this fix in Supabase SQL Editor:"}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const grantFix = `grant usage on schema public to anon, authenticated, service_role;\ngrant select, insert, update, delete on table public.bookmarks, public.emails, public.folders, public.tags, public.prompts, public.tokens to anon, authenticated, service_role;`;
                      await navigator.clipboard.writeText(grantFix);
                      notify(isAr ? "📋 تم نسخ أمر GRANT! شغّله في Supabase -> SQL Editor." : "📋 Copied GRANT SQL fix!");
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[11px] cursor-pointer"
                  >
                    {isAr ? "نسخ كود إصلاح الصلاحيات GRANT" : "Copy GRANT Fix SQL"}
                  </button>
                </div>
              )}
          </div>
        )}
      </div>

      {/* SECTION 3: INTERACTIVE ALL-TABLES WORKSPACE MANAGER (SAVE, DELETE, COPY, PASTE, SEARCH) */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 shadow-sm space-y-5">
        {/* Table Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 dark:border-gray-800 pb-4">
          {WORKSPACE_TABLE_KEYS.map((tbl) => {
            const isSel = activeTable === tbl;
            return (
              <button
                key={tbl}
                id={`tab_data_table_${tbl}`}
                type="button"
                onClick={() => {
                  setActiveTable(tbl);
                  setConfirmDeleteRowId(null);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 cursor-pointer transition ${
                  isSel
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                }`}
              >
                <span>{isAr ? TABLE_LABELS[tbl].ar : TABLE_LABELS[tbl].en}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md font-mono text-[10px] ${
                    isSel ? "bg-white/20 text-white" : "bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300"
                  }`}
                >
                  {dataset[tbl].length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Action Toolbar: Search + Add/Save + Copy + Paste */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? "بحث فوري داخل الجدول المحدد..." : "Search inside active table..."}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-xs text-gray-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              id="btn_data_hub_add_row"
              type="button"
              onClick={openCreateModal}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isAr ? "إضافة / حفظ سجل" : "Add / Save Row"}</span>
            </button>

            <button
              id="btn_data_hub_paste"
              type="button"
              onClick={handlePasteFromClipboardButton}
              className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>{isAr ? "لصق (Paste)" : "Paste"}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyRows(filteredRows, "tsv", isAr ? "الجدول لإكسل" : "table TSV")}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              title={isAr ? "نسخ متوافق مع اللصق في Excel" : "Copy TSV for Excel"}
            >
              <Copy className="w-3.5 h-3.5 text-emerald-600" />
              <span>{isAr ? "نسخ Excel" : "Copy Excel"}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyRows(filteredRows, "csv", "CSV")}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-sky-600" />
              <span>{isAr ? "نسخ CSV" : "Copy CSV"}</span>
            </button>

            <button
              type="button"
              onClick={() => handleCopyRows(filteredRows, "json", "JSON")}
              className="px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-indigo-600" />
              <span>{isAr ? "نسخ JSON" : "Copy JSON"}</span>
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto border border-gray-100 dark:border-gray-800 rounded-2xl">
          <table className="w-full text-xs text-start">
            <thead className="bg-gray-50 dark:bg-gray-950 text-gray-600 dark:text-gray-300 border-b border-gray-200 dark:border-gray-800">
              <tr>
                <th className="py-3 px-4 font-extrabold text-start">#</th>
                {activeTable === "bookmarks" && (
                  <>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "العنوان" : "Title"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "الرابط" : "URL"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "التصنيف" : "Category"}</th>
                  </>
                )}
                {activeTable === "emails" && (
                  <>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "البريد الإلكتروني" : "Email"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "الاسم / الشركة" : "Name / Company"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "الأولوية" : "Priority"}</th>
                  </>
                )}
                {activeTable === "folders" && (
                  <>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "اسم المجلد" : "Folder Name"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "النوع" : "Type"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">ID</th>
                  </>
                )}
                {activeTable === "tags" && (
                  <>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "الوسم" : "Tag"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "اللون" : "Color"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">ID</th>
                  </>
                )}
                {activeTable === "prompts" && (
                  <>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "العنوان" : "Title"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "المزوّد" : "Provider"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "النص" : "Prompt"}</th>
                  </>
                )}
                {activeTable === "tokens" && (
                  <>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "الاسم" : "Name"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "المنصة" : "Provider"}</th>
                    <th className="py-3 px-4 font-extrabold text-start">{isAr ? "الحالة" : "Status"}</th>
                  </>
                )}
                <th className="py-3 px-4 font-extrabold text-end">{isAr ? "إجراءات (حفظ / نسخ / حذف)" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-400">
                    {isAr ? "لا توجد سجلات في هذا الجدول حالياً." : "No records found in this table."}
                  </td>
                </tr>
              ) : (
                filteredRows.map((row: any, idx: number) => (
                  <tr key={row.id || idx} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40 transition">
                    <td className="py-2.5 px-4 font-mono text-gray-400">{idx + 1}</td>

                    {activeTable === "bookmarks" && (
                      <>
                        <td className="py-2.5 px-4 font-bold text-gray-900 dark:text-white max-w-[220px] truncate">{row.title}</td>
                        <td className="py-2.5 px-4 font-mono text-indigo-600 dark:text-indigo-400 max-w-[260px] truncate" dir="ltr">{row.url}</td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 font-mono text-[10px]">{row.category}</span>
                          {row.isBroken && (
                            <span className="ms-1 px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-bold">Broken</span>
                          )}
                        </td>
                      </>
                    )}

                    {activeTable === "emails" && (
                      <>
                        <td className="py-2.5 px-4 font-mono font-bold text-emerald-700 dark:text-emerald-300" dir="ltr">{row.email}</td>
                        <td className="py-2.5 px-4 text-gray-700 dark:text-gray-300">{row.name || row.company || "-"}</td>
                        <td className="py-2.5 px-4 font-mono text-[10px]">{row.priority}</td>
                      </>
                    )}

                    {activeTable === "folders" && (
                      <>
                        <td className="py-2.5 px-4 font-bold text-gray-900 dark:text-white">{row.name}</td>
                        <td className="py-2.5 px-4 font-mono text-[10px]">{row.type}</td>
                        <td className="py-2.5 px-4 font-mono text-gray-400 text-[10px]">{row.id}</td>
                      </>
                    )}

                    {activeTable === "tags" && (
                      <>
                        <td className="py-2.5 px-4 font-bold text-gray-900 dark:text-white">{row.name}</td>
                        <td className="py-2.5 px-4 font-mono text-[10px] flex items-center gap-1.5">
                          <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: row.color || "#6366f1" }} />
                          <span>{row.color}</span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-gray-400 text-[10px]">{row.id}</td>
                      </>
                    )}

                    {activeTable === "prompts" && (
                      <>
                        <td className="py-2.5 px-4 font-bold text-gray-900 dark:text-white max-w-[200px] truncate">{isAr ? row.titleAr : row.titleEn}</td>
                        <td className="py-2.5 px-4 font-mono text-[10px]">{row.targetProvider}</td>
                        <td className="py-2.5 px-4 text-gray-500 dark:text-gray-400 max-w-[280px] truncate">{row.promptText}</td>
                      </>
                    )}

                    {activeTable === "tokens" && (
                      <>
                        <td className="py-2.5 px-4 font-bold text-gray-900 dark:text-white">{row.name}</td>
                        <td className="py-2.5 px-4 font-mono text-[10px]">{row.provider}</td>
                        <td className="py-2.5 px-4 font-mono text-[10px]">
                          {row.verifiedStatus === "valid" ? "✅ Valid" : row.isActive ? "⚡ Active" : row.environment}
                        </td>
                      </>
                    )}

                    <td className="py-2.5 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleCopyRows([row], "json", row.title || row.name || row.email || row.id)}
                          className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
                          title={isAr ? "نسخ السجل" : "Copy Row"}
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 cursor-pointer"
                          title={isAr ? "تعديل وحفظ" : "Edit & Save"}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteRowId === row.id ? (
                          <div className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/40 px-1.5 py-0.5 rounded-lg border border-rose-200 dark:border-rose-900">
                            <button
                              type="button"
                              onClick={() => deleteSingleRecord(row.id)}
                              className="p-0.5 text-rose-600 cursor-pointer"
                              title={isAr ? "تأكيد الحذف" : "Confirm"}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteRowId(null)}
                              className="p-0.5 text-gray-500 cursor-pointer"
                              title={isAr ? "إلغاء" : "Cancel"}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteRowId(row.id)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            title={isAr ? "حذف" : "Delete"}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: ADD / EDIT RECORD */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form
            onSubmit={saveSingleRecord}
            className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                {editingRowId
                  ? isAr
                    ? `تعديل سجل في (${TABLE_LABELS[activeTable].ar})`
                    : `Edit ${TABLE_LABELS[activeTable].en}`
                  : isAr
                  ? `إضافة سجل جديد في (${TABLE_LABELS[activeTable].ar})`
                  : `Add New ${TABLE_LABELS[activeTable].en}`}
              </h3>
              <button type="button" onClick={() => setEditorOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeTable === "bookmarks" && (
              <div className="space-y-3">
                <input
                  required
                  type="text"
                  value={formState.title || ""}
                  onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                  placeholder={isAr ? "عنوان الرابط *" : "Title *"}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                />
                <input
                  required
                  type="url"
                  dir="ltr"
                  value={formState.url || ""}
                  onChange={(e) => setFormState({ ...formState, url: e.target.value })}
                  placeholder="https://example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 font-mono"
                />
                <select
                  value={formState.category || CategoryType.TECH}
                  onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                >
                  {Object.values(CategoryType).map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <textarea
                  rows={2}
                  value={formState.description || ""}
                  onChange={(e) => setFormState({ ...formState, description: e.target.value })}
                  placeholder={isAr ? "الوصف" : "Description"}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                />
              </div>
            )}

            {activeTable === "emails" && (
              <div className="space-y-3">
                <input
                  required
                  type="email"
                  dir="ltr"
                  value={formState.email || ""}
                  onChange={(e) => setFormState({ ...formState, email: e.target.value })}
                  placeholder="contact@company.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 font-mono"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={formState.name || ""}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder={isAr ? "الاسم" : "Name"}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                  />
                  <input
                    type="text"
                    value={formState.company || ""}
                    onChange={(e) => setFormState({ ...formState, company: e.target.value })}
                    placeholder={isAr ? "الشركة" : "Company"}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                  />
                </div>
                <select
                  value={formState.priority || PriorityType.MEDIUM}
                  onChange={(e) => setFormState({ ...formState, priority: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                >
                  <option value={PriorityType.HIGH}>HIGH</option>
                  <option value={PriorityType.MEDIUM}>MEDIUM</option>
                  <option value={PriorityType.LOW}>LOW</option>
                </select>
              </div>
            )}

            {activeTable === "folders" && (
              <div className="space-y-3">
                <input
                  required
                  type="text"
                  value={formState.name || ""}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder={isAr ? "اسم المجلد *" : "Folder name *"}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                />
                <select
                  value={formState.type || "all"}
                  onChange={(e) => setFormState({ ...formState, type: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                >
                  <option value="all">all</option>
                  <option value="bookmark">bookmark</option>
                  <option value="email">email</option>
                </select>
              </div>
            )}

            {activeTable === "tags" && (
              <div className="space-y-3">
                <input
                  required
                  type="text"
                  value={formState.name || ""}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder={isAr ? "اسم الوسم *" : "Tag name *"}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                />
                <input
                  type="color"
                  value={formState.color || "#6366f1"}
                  onChange={(e) => setFormState({ ...formState, color: e.target.value })}
                  className="w-16 h-10 rounded-lg border border-gray-200 cursor-pointer"
                />
              </div>
            )}

            {activeTable === "prompts" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    type="text"
                    value={formState.titleAr || ""}
                    onChange={(e) => setFormState({ ...formState, titleAr: e.target.value })}
                    placeholder={isAr ? "العنوان بالعربية *" : "Arabic Title *"}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                  />
                  <input
                    type="text"
                    value={formState.titleEn || ""}
                    onChange={(e) => setFormState({ ...formState, titleEn: e.target.value })}
                    placeholder="English Title"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                  />
                </div>
                <textarea
                  required
                  rows={4}
                  value={formState.promptText || ""}
                  onChange={(e) => setFormState({ ...formState, promptText: e.target.value })}
                  placeholder={isAr ? "نص البرومبت *" : "Prompt text *"}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                />
              </div>
            )}

            {activeTable === "tokens" && (
              <div className="space-y-3">
                <input
                  required
                  type="text"
                  value={formState.name || ""}
                  onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                  placeholder={isAr ? "اسم المفتاح *" : "Token Name *"}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                />
                <select
                  value={formState.provider || "custom"}
                  onChange={(e) => setFormState({ ...formState, provider: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950"
                >
                  {["groq", "supabase", "openai", "anthropic", "huggingface", "github", "firebase", "custom"].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <input
                  required
                  type="password"
                  dir="ltr"
                  value={formState.tokenValue || ""}
                  onChange={(e) => setFormState({ ...formState, tokenValue: e.target.value })}
                  placeholder="Secret token / API key"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 font-mono"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={formState.baseUrl || ""}
                  onChange={(e) => setFormState({ ...formState, baseUrl: e.target.value })}
                  placeholder="Base URL (optional)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 font-mono"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 font-bold cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="submit"
                disabled={savingRow}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingRow ? (isAr ? "جاري الحفظ..." : "Saving...") : isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: PASTE & IMPORT */}
      {pasteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-2xl rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                <ClipboardPaste className="w-4 h-4 text-amber-500" />
                <span>
                  {isAr
                    ? `لصق واستيراد بيانات في (${TABLE_LABELS[activeTable].ar})`
                    : `Paste Data into ${TABLE_LABELS[activeTable].en}`}
                </span>
              </h3>
              <button type="button" onClick={() => setPasteOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-gray-500 dark:text-gray-400">
              {isAr
                ? "الصق نصوص JSON أو صفوف منسوخة من Excel (TSV) أو CSV أو قائمة روابط/إيميلات سطراً بسطر، وسيتم تحليلها وحفظها في الجدول فوراً."
                : "Paste JSON, rows copied from Excel (TSV), CSV, or newline-separated URLs/emails."}
            </p>

            <textarea
              rows={8}
              dir="ltr"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='[{"title": "Example", "url": "https://example.com"}]'
              className="w-full p-3.5 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 font-mono text-xs text-gray-900 dark:text-white"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPasteOpen(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 font-bold cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={pasteBusy || !pasteText.trim()}
                onClick={handleImportPasted}
                className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{pasteBusy ? (isAr ? "جاري الحفظ..." : "Importing...") : isAr ? "تحليل وحفظ اللصق" : "Parse & Save"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SUPABASE SQL SCHEMA */}
      {sqlModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-3xl rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <h3 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
                <Code2 className="w-4 h-4 text-emerald-500" />
                <span>{isAr ? "كود إنشاء الجداول الستة في Supabase SQL Editor" : "Supabase PostgreSQL Schema SQL"}</span>
              </h3>
              <button type="button" onClick={() => setSqlModalOpen(false)} className="text-gray-400 hover:text-gray-600 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre
              dir="ltr"
              className="p-4 rounded-2xl bg-slate-950 text-emerald-300 font-mono text-[11px] max-h-96 overflow-auto"
            >
              {schemaSql}
            </pre>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(schemaSql);
                  notify(isAr ? "📋 تم نسخ كود SQL! شغّله في Supabase -> SQL Editor." : "📋 Copied SQL! Run it in Supabase SQL Editor.");
                }}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{isAr ? "نسخ كود SQL" : "Copy SQL Script"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANDATORY CONFIRMATION DIALOG FOR GOOGLE DRIVE FILE DELETION */}
      {confirmDeleteDriveFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-900 border border-rose-200 dark:border-rose-900 w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h3 className="text-sm font-extrabold">
                {isAr ? "تأكيد حذف ملف من Google Drive" : "Confirm Google Drive File Deletion"}
              </h3>
            </div>
            <p className="text-gray-600 dark:text-gray-300 leading-relaxed">
              {isAr
                ? `هل أنت متأكد من حذف الملف "${confirmDeleteDriveFile.name}" من Google Drive؟ لا يمكن التراجع عن هذا الإجراء.`
                : `Are you sure you want to delete "${confirmDeleteDriveFile.name}" from your Google Drive?`}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteDriveFile(null)}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700 font-bold cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={handleConfirmDeleteFromDrive}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? "نعم، احذف من Drive" : "Delete from Drive"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
