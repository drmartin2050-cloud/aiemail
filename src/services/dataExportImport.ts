/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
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

export const WORKSPACE_TABLE_KEYS = [
  "bookmarks",
  "emails",
  "folders",
  "tags",
  "prompts",
  "tokens"
] as const;

export type WorkspaceTableKey = (typeof WORKSPACE_TABLE_KEYS)[number];

export interface WorkspaceDataset {
  bookmarks: Bookmark[];
  emails: EmailContact[];
  folders: Folder[];
  tags: Tag[];
  prompts: AIPrompt[];
  tokens: ApiToken[];
}

export type ExportFormat = "xlsx" | "pdf" | "csv" | "json";

export const TABLE_LABELS: Record<
  WorkspaceTableKey,
  { ar: string; en: string; sheetName: string; columns: string[] }
> = {
  bookmarks: {
    ar: "الروابط والمواقع",
    en: "Bookmarks",
    sheetName: "bookmarks",
    columns: ["id", "title", "url", "category", "description", "tags", "favorite", "isBroken", "folderId", "visitCount", "createdAt", "updatedAt"]
  },
  emails: {
    ar: "الإيميلات وجهات الاتصال",
    en: "Emails",
    sheetName: "emails",
    columns: ["id", "email", "name", "domain", "company", "category", "priority", "tags", "favorite", "verified", "isDisposable", "communicationCount", "notes", "folderId", "createdAt", "updatedAt"]
  },
  folders: {
    ar: "المجلدات",
    en: "Folders",
    sheetName: "folders",
    columns: ["id", "name", "type", "parentId", "userId", "createdAt"]
  },
  tags: {
    ar: "الوسوم",
    en: "Tags",
    sheetName: "tags",
    columns: ["id", "name", "color", "userId"]
  },
  prompts: {
    ar: "بنك البرومبات",
    en: "Prompts",
    sheetName: "prompts",
    columns: ["id", "titleAr", "titleEn", "targetProvider", "categoryAr", "categoryEn", "promptText", "createdAt"]
  },
  tokens: {
    ar: "التوكينات ومفاتيح API",
    en: "Tokens",
    sheetName: "tokens",
    columns: ["id", "name", "provider", "environment", "baseUrl", "model", "isActive", "verifiedStatus", "verifiedDetail", "notes", "tokenValue", "createdAt", "updatedAt"]
  }
};

function serializeCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (Array.isArray(val)) return val.map((x) => String(x)).join(" | ");
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

function escapeCsvCell(val: unknown): string {
  const s = serializeCell(val);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function normalizeTableRowsForSheet(table: WorkspaceTableKey, rows: Record<string, any>[]): Record<string, any>[] {
  const cols = TABLE_LABELS[table].columns;
  return rows.map((row) => {
    const out: Record<string, any> = {};
    for (const c of cols) {
      const v = row?.[c];
      out[c] = Array.isArray(v) ? v.join(" | ") : v === undefined || v === null ? "" : v;
    }
    return out;
  });
}

export function formatRowsForClipboard(
  rows: Record<string, any>[],
  format: "json" | "csv" | "tsv",
  tableKey?: WorkspaceTableKey
): string {
  if (format === "json") {
    return JSON.stringify(rows, null, 2);
  }
  const cols = tableKey
    ? TABLE_LABELS[tableKey].columns
    : Array.from(new Set(rows.flatMap((r) => Object.keys(r || {}))));
  if (cols.length === 0) return "";
  const sep = format === "tsv" ? "\t" : ",";
  const formatVal = (v: unknown) =>
    format === "tsv"
      ? serializeCell(v).replace(/[\t\r\n]+/g, " ")
      : escapeCsvCell(v);
  const lines = [cols.join(sep)];
  for (const row of rows) {
    lines.push(cols.map((c) => formatVal(row?.[c])).join(sep));
  }
  return lines.join("\n");
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [""];
  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(w).width > maxWidth) {
        let chunk = "";
        for (const ch of w) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        current = chunk;
      } else {
        current = w;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function summarizeRowForPdf(table: WorkspaceTableKey, row: Record<string, any>): string[] {
  if (table === "bookmarks") {
    return [
      String(row.title || "-"),
      String(row.url || "-"),
      String(row.category || "OTHER"),
      row.isBroken ? "Broken" : "Active"
    ];
  }
  if (table === "emails") {
    return [
      String(row.name || row.company || "-"),
      String(row.email || "-"),
      String(row.priority || "medium"),
      row.isDisposable ? "Disposable" : row.verified ? "Verified" : "Pending"
    ];
  }
  if (table === "folders") {
    return [String(row.name || "-"), String(row.type || "all"), String(row.id || "-")];
  }
  if (table === "tags") {
    return [String(row.name || "-"), String(row.color || "#6366f1"), String(row.id || "-")];
  }
  if (table === "prompts") {
    return [
      String(row.titleAr || row.titleEn || "-"),
      String(row.targetProvider || "groq"),
      String(row.promptText || "").slice(0, 90)
    ];
  }
  return [
    String(row.name || "-"),
    String(row.provider || "-"),
    String(row.environment || "production"),
    String(row.verifiedStatus || "untested")
  ];
}

function getPdfHeadersForTable(table: WorkspaceTableKey, isAr: boolean): string[] {
  if (table === "bookmarks") {
    return isAr ? ["العنوان", "الرابط", "التصنيف", "الحالة"] : ["Title", "URL", "Category", "Status"];
  }
  if (table === "emails") {
    return isAr ? ["الاسم / الشركة", "البريد الإلكتروني", "الأولوية", "التحقق"] : ["Name / Company", "Email", "Priority", "Status"];
  }
  if (table === "folders") {
    return isAr ? ["اسم المجلد", "النوع", "المعرف"] : ["Folder Name", "Type", "ID"];
  }
  if (table === "tags") {
    return isAr ? ["الوسم", "اللون", "المعرف"] : ["Tag", "Color", "ID"];
  }
  if (table === "prompts") {
    return isAr ? ["العنوان", "المزوّد", "مقتطف النص"] : ["Title", "Provider", "Excerpt"];
  }
  return isAr ? ["الاسم", "المنصة", "البيئة", "الحالة"] : ["Name", "Provider", "Environment", "Status"];
}

async function generateCanvasPdfBlob(
  dataset: WorkspaceDataset,
  tablesToExport: WorkspaceTableKey[],
  language: "ar" | "en"
): Promise<Blob> {
  const isAr = language === "ar";
  const pageWidth = 1120;
  const pageHeight = 1584;
  const margin = 52;
  const contentWidth = pageWidth - margin * 2;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4"
  });

  const makePage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = pageWidth;
    canvas.height = pageHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, pageWidth, pageHeight);
    ctx.direction = isAr ? "rtl" : "ltr";
    return { canvas, ctx };
  };

  let { canvas, ctx } = makePage();
  let pageCount = 1;
  let y = margin;

  const drawHeaderBanner = (c: CanvasRenderingContext2D, subtitle: string) => {
    c.fillStyle = "#1e1b4b";
    c.fillRect(margin, margin, contentWidth, 92);
    c.fillStyle = "#ffffff";
    c.font = "bold 26px Tajawal, Cairo, Arial, sans-serif";
    c.textAlign = isAr ? "right" : "left";
    const xPos = isAr ? pageWidth - margin - 24 : margin + 24;
    c.fillText(
      isAr ? "تقرير قاعدة بيانات مساحة العمل الذكية" : "Smart Workspace Database Export",
      xPos,
      margin + 40
    );
    c.fillStyle = "#c7d2fe";
    c.font = "16px Tajawal, Cairo, Arial, sans-serif";
    c.fillText(subtitle, xPos, margin + 70);
  };

  const pushNewPage = () => {
    doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 595.28, 841.89);
    doc.addPage();
    pageCount++;
    const next = makePage();
    canvas = next.canvas;
    ctx = next.ctx;
    y = margin;
  };

  const totalCount = tablesToExport.reduce((acc, k) => acc + (dataset[k]?.length || 0), 0);
  drawHeaderBanner(
    ctx,
    isAr
      ? `تاريخ التصدير: ${new Date().toLocaleString("ar-EG")} | إجمالي السجلات: ${totalCount}`
      : `Exported: ${new Date().toLocaleString()} | Total Records: ${totalCount}`
  );
  y += 116;

  for (const tbl of tablesToExport) {
    const rows = dataset[tbl] || [];
    const meta = TABLE_LABELS[tbl];
    const headers = getPdfHeadersForTable(tbl, isAr);

    if (y + 110 > pageHeight - margin) {
      pushNewPage();
    }

    // Section Title Bar
    ctx.fillStyle = "#eef2ff";
    ctx.fillRect(margin, y, contentWidth, 42);
    ctx.fillStyle = "#312e81";
    ctx.font = "bold 19px Tajawal, Cairo, Arial, sans-serif";
    ctx.textAlign = isAr ? "right" : "left";
    ctx.fillText(
      `${isAr ? meta.ar : meta.en} (${rows.length})`,
      isAr ? pageWidth - margin - 16 : margin + 16,
      y + 27
    );
    y += 48;

    const colWidth = contentWidth / headers.length;
    // Table Column Headers
    ctx.fillStyle = "#334155";
    ctx.fillRect(margin, y, contentWidth, 34);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 14px Tajawal, Cairo, Arial, sans-serif";
    headers.forEach((h, idx) => {
      const cellX = isAr
        ? pageWidth - margin - idx * colWidth - 10
        : margin + idx * colWidth + 10;
      ctx.textAlign = isAr ? "right" : "left";
      ctx.fillText(h, cellX, y + 22);
    });
    y += 34;

    if (rows.length === 0) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(margin, y, contentWidth, 34);
      ctx.fillStyle = "#64748b";
      ctx.font = "14px Tajawal, Cairo, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isAr ? "لا توجد سجلات" : "No records", pageWidth / 2, y + 22);
      y += 46;
      continue;
    }

    rows.forEach((row, rIdx) => {
      const cells = summarizeRowForPdf(tbl, row);
      ctx.font = "13px Tajawal, Cairo, Arial, sans-serif";
      const wrappedCols = cells.map((val) => wrapCanvasText(ctx, val, colWidth - 20).slice(0, 3));
      const maxLines = Math.max(1, ...wrappedCols.map((l) => l.length));
      const rowHeight = maxLines * 19 + 14;

      if (y + rowHeight > pageHeight - margin - 24) {
        pushNewPage();
        // Repeat table header on new page
        ctx.fillStyle = "#334155";
        ctx.fillRect(margin, y, contentWidth, 32);
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 13px Tajawal, Cairo, Arial, sans-serif";
        headers.forEach((h, idx) => {
          const cellX = isAr
            ? pageWidth - margin - idx * colWidth - 10
            : margin + idx * colWidth + 10;
          ctx.textAlign = isAr ? "right" : "left";
          ctx.fillText(h, cellX, y + 21);
        });
        y += 32;
      }

      ctx.fillStyle = rIdx % 2 === 0 ? "#ffffff" : "#f8fafc";
      ctx.fillRect(margin, y, contentWidth, rowHeight);
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.strokeRect(margin, y, contentWidth, rowHeight);

      ctx.fillStyle = "#0f172a";
      ctx.font = "13px Tajawal, Cairo, Arial, sans-serif";
      wrappedCols.forEach((lines, idx) => {
        const cellX = isAr
          ? pageWidth - margin - idx * colWidth - 10
          : margin + idx * colWidth + 10;
        ctx.textAlign = isAr ? "right" : "left";
        lines.forEach((lineText, lIdx) => {
          ctx.fillText(lineText, cellX, y + 20 + lIdx * 19);
        });
      });

      y += rowHeight;
    });

    y += 24;
  }

  // Footer
  ctx.fillStyle = "#94a3b8";
  ctx.font = "12px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`Page ${pageCount}`, pageWidth / 2, pageHeight - 20);

  doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 595.28, 841.89);
  return doc.output("blob");
}

export async function buildExportBlob(
  dataset: WorkspaceDataset,
  format: ExportFormat,
  options?: {
    singleTable?: WorkspaceTableKey;
    language?: "ar" | "en";
    includeTokens?: boolean;
  }
): Promise<{ blob: Blob; fileName: string; mimeType: string }> {
  const singleTable = options?.singleTable;
  const language = options?.language || "ar";
  const includeTokens = options?.includeTokens ?? true;
  const dateStamp = new Date().toISOString().slice(0, 10);
  const scopeSlug = singleTable || "all_tables";

  const sanitizedDataset: WorkspaceDataset = {
    bookmarks: dataset.bookmarks || [],
    emails: dataset.emails || [],
    folders: dataset.folders || [],
    tags: dataset.tags || [],
    prompts: dataset.prompts || [],
    tokens: includeTokens ? dataset.tokens || [] : []
  };

  const tablesToExport: WorkspaceTableKey[] = singleTable
    ? [singleTable]
    : WORKSPACE_TABLE_KEYS.filter((k) => includeTokens || k !== "tokens");

  if (format === "json") {
    const payload = singleTable
      ? {
          version: "17.0.0",
          exportedAt: new Date().toISOString(),
          table: singleTable,
          rows: sanitizedDataset[singleTable]
        }
      : {
          version: "17.0.0",
          exportedAt: new Date().toISOString(),
          bookmarks: sanitizedDataset.bookmarks,
          emails: sanitizedDataset.emails,
          folders: sanitizedDataset.folders,
          tags: sanitizedDataset.tags,
          prompts: sanitizedDataset.prompts,
          tokens: sanitizedDataset.tokens
        };
    const mimeType = "application/json";
    return {
      blob: new Blob([JSON.stringify(payload, null, 2)], { type: mimeType }),
      fileName: `smart_workspace_${scopeSlug}_${dateStamp}.json`,
      mimeType
    };
  }

  if (format === "csv") {
    let csvText = "";
    if (singleTable) {
      csvText = formatRowsForClipboard(sanitizedDataset[singleTable], "csv", singleTable);
    } else {
      const unifiedCols = Array.from(
        new Set(tablesToExport.flatMap((t) => TABLE_LABELS[t].columns))
      );
      const header = ["_table", ...unifiedCols];
      const lines = [header.join(",")];
      for (const tbl of tablesToExport) {
        for (const row of sanitizedDataset[tbl]) {
          const line = [tbl, ...unifiedCols.map((c) => escapeCsvCell((row as any)?.[c]))];
          lines.push(line.join(","));
        }
      }
      csvText = lines.join("\n");
    }
    const mimeType = "text/csv;charset=utf-8";
    return {
      blob: new Blob(["\uFEFF" + csvText], { type: mimeType }),
      fileName: `smart_workspace_${scopeSlug}_${dateStamp}.csv`,
      mimeType
    };
  }

  if (format === "xlsx") {
    const wb = XLSX.utils.book_new();
    for (const tbl of tablesToExport) {
      const normalized = normalizeTableRowsForSheet(tbl, sanitizedDataset[tbl]);
      const cols = TABLE_LABELS[tbl].columns;
      const ws =
        normalized.length > 0
          ? XLSX.utils.json_to_sheet(normalized, { header: cols })
          : XLSX.utils.aoa_to_sheet([cols]);
      ws["!cols"] = cols.map((c) => ({
        wch: Math.min(42, Math.max(c.length + 4, 16))
      }));
      XLSX.utils.book_append_sheet(wb, ws, TABLE_LABELS[tbl].sheetName);
    }
    const buf = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const mimeType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    return {
      blob: new Blob([buf], { type: mimeType }),
      fileName: `smart_workspace_${scopeSlug}_${dateStamp}.xlsx`,
      mimeType
    };
  }

  // PDF format
  const pdfBlob = await generateCanvasPdfBlob(sanitizedDataset, tablesToExport, language);
  return {
    blob: pdfBlob,
    fileName: `smart_workspace_${scopeSlug}_${dateStamp}.pdf`,
    mimeType: "application/pdf"
  };
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseDelimitedLine(line: string, sep: string): string[] {
  if (sep === "\t") {
    return line.split("\t").map((cell) => cell.trim());
  }
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === sep) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function splitCsvLines(rawText: string): string[] {
  const clean = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
      current += ch;
    } else if (ch === "\n" && !inQuotes) {
      if (current.trim().length > 0) lines.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) lines.push(current);
  return lines;
}

function coerceImportedRow(table: WorkspaceTableKey, raw: Record<string, any>): Record<string, any> | null {
  const now = new Date().toISOString();
  const parseTags = (v: unknown): string[] => {
    if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
    if (typeof v === "string" && v.trim()) {
      return v.split(/[|,]/).map((x) => x.trim()).filter(Boolean);
    }
    return [];
  };
  const parseBool = (v: unknown, def = false): boolean => {
    if (typeof v === "boolean") return v;
    const s = String(v ?? "").trim().toLowerCase();
    if (s === "true" || s === "1" || s === "yes") return true;
    if (s === "false" || s === "0" || s === "no") return false;
    return def;
  };
  const normalizeCat = (v: unknown): CategoryType => {
    const upper = String(v || "OTHER").trim().toUpperCase();
    if (Object.values(CategoryType).includes(upper as CategoryType)) {
      return upper as CategoryType;
    }
    return CategoryType.OTHER;
  };

  if (table === "bookmarks") {
    const url = String(raw.url || "").trim();
    if (!url) return null;
    return {
      ...(raw.id ? { id: String(raw.id) } : {}),
      url,
      title: String(raw.title || url),
      description: String(raw.description || ""),
      category: normalizeCat(raw.category),
      tags: parseTags(raw.tags),
      favorite: parseBool(raw.favorite, false),
      isBroken: parseBool(raw.isBroken, false),
      ...(raw.folderId ? { folderId: String(raw.folderId) } : {}),
      ...(raw.faviconUrl ? { faviconUrl: String(raw.faviconUrl) } : {}),
      visitCount: Number(raw.visitCount || 0) || 0,
      createdAt: raw.createdAt ? String(raw.createdAt) : now
    };
  }
  if (table === "emails") {
    const emailCandidate =
      raw.email ??
      raw.Email ??
      raw.EMAIL ??
      raw["e-mail"] ??
      raw["E-mail"] ??
      raw.mail ??
      raw.Mail ??
      raw.account ??
      raw.Account ??
      raw["email address"] ??
      raw["Email Address"] ??
      raw["البريد"] ??
      raw["الايميل"] ??
      raw["الإيميل"] ??
      raw["البريد الإلكتروني"] ??
      raw["الحساب"] ??
      Object.values(raw).find((v) => typeof v === "string" && /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(v));
    const emailMatch = String(emailCandidate || "").match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    const email = (emailMatch ? emailMatch[0] : String(emailCandidate || "")).trim().toLowerCase();
    if (!email || !email.includes("@")) return null;
    const domain = String(raw.domain || email.split("@")[1] || "example.com").toLowerCase();
    const prioRaw = String(raw.priority || "medium").toLowerCase();
    const priority = Object.values(PriorityType).includes(prioRaw as PriorityType)
      ? (prioRaw as PriorityType)
      : PriorityType.MEDIUM;
    const resolvedName = raw.name || raw.Name || raw["الاسم"];
    const resolvedNotes = raw.notes || raw.Notes || raw["ملاحظات"] || raw["كلمة المرور"] || raw.password;
    return {
      ...(raw.id ? { id: String(raw.id) } : {}),
      email,
      ...(resolvedName ? { name: String(resolvedName) } : {}),
      domain,
      ...(raw.company || raw.Company ? { company: String(raw.company || raw.Company) } : {}),
      category: normalizeCat(raw.category || raw.Category),
      tags: parseTags(raw.tags || raw.Tags),
      favorite: parseBool(raw.favorite, false),
      priority,
      ...(raw.folderId ? { folderId: String(raw.folderId) } : {}),
      ...(resolvedNotes ? { notes: String(resolvedNotes) } : {}),
      communicationCount: Number(raw.communicationCount || 0) || 0,
      verified: parseBool(raw.verified, false),
      isDisposable: parseBool(raw.isDisposable, false),
      createdAt: raw.createdAt ? String(raw.createdAt) : now
    };
  }
  if (table === "folders") {
    const name = String(raw.name || "").trim();
    if (!name) return null;
    const type = ["bookmark", "email", "all"].includes(String(raw.type || "")) ? String(raw.type) : "all";
    return {
      ...(raw.id ? { id: String(raw.id) } : {}),
      name,
      parentId: raw.parentId ? String(raw.parentId) : null,
      type
    };
  }
  if (table === "tags") {
    const name = String(raw.name || "").trim();
    if (!name) return null;
    return {
      ...(raw.id ? { id: String(raw.id) } : {}),
      name,
      color: String(raw.color || "#6366f1")
    };
  }
  if (table === "prompts") {
    const promptText = String(raw.promptText || "").trim();
    if (!promptText) return null;
    return {
      ...(raw.id ? { id: String(raw.id) } : {}),
      titleAr: String(raw.titleAr || raw.titleEn || "برومبت مستورد"),
      titleEn: String(raw.titleEn || raw.titleAr || "Imported Prompt"),
      promptText,
      targetProvider: String(raw.targetProvider || "groq"),
      categoryAr: String(raw.categoryAr || "عام"),
      categoryEn: String(raw.categoryEn || "General")
    };
  }
  const name = String(raw.name || "").trim();
  const tokenValue = String(raw.tokenValue || "").trim();
  if (!name || !tokenValue) return null;
  return {
    ...(raw.id ? { id: String(raw.id) } : {}),
    name,
    provider: String(raw.provider || "custom"),
    tokenValue,
    ...(raw.baseUrl ? { baseUrl: String(raw.baseUrl) } : {}),
    ...(raw.model ? { model: String(raw.model) } : {}),
    environment: ["production", "development", "testing"].includes(String(raw.environment || ""))
      ? String(raw.environment)
      : "production",
    ...(raw.notes ? { notes: String(raw.notes) } : {}),
    isActive: parseBool(raw.isActive, false),
    favorite: parseBool(raw.favorite, false)
  };
}

function inferTableFromRow(row: Record<string, any>, fallback: WorkspaceTableKey): WorkspaceTableKey {
  if (typeof row._table === "string" && (WORKSPACE_TABLE_KEYS as readonly string[]).includes(row._table)) {
    return row._table as WorkspaceTableKey;
  }
  if (row.url || row.URL) return "bookmarks";
  if (
    row.email ||
    row.Email ||
    row.account ||
    row.Account ||
    row["البريد"] ||
    row["الايميل"] ||
    Object.values(row).some((v) => typeof v === "string" && /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(v))
  ) {
    return "emails";
  }
  if (row.promptText) return "prompts";
  if (row.tokenValue) return "tokens";
  if (row.color && row.name && !row.type) return "tags";
  if (row.type && row.name) return "folders";
  return fallback;
}

export function parseStructuredObjectToTables(
  parsed: any,
  fallbackTable: WorkspaceTableKey = "bookmarks"
): { tables: Partial<Record<WorkspaceTableKey, any[]>>; totalRows: number } {
  const tables: Partial<Record<WorkspaceTableKey, any[]>> = {};
  let totalRows = 0;

  if (Array.isArray(parsed)) {
    for (const raw of parsed) {
      if (!raw || typeof raw !== "object") continue;
      const tbl = inferTableFromRow(raw, fallbackTable);
      const coerced = coerceImportedRow(tbl, raw);
      if (coerced) {
        tables[tbl] = tables[tbl] || [];
        tables[tbl]!.push(coerced);
        totalRows++;
      }
    }
    return { tables, totalRows };
  }

  if (parsed && typeof parsed === "object") {
    if (typeof parsed.table === "string" && Array.isArray(parsed.rows)) {
      const tbl = (WORKSPACE_TABLE_KEYS as readonly string[]).includes(parsed.table)
        ? (parsed.table as WorkspaceTableKey)
        : fallbackTable;
      tables[tbl] = [];
      for (const raw of parsed.rows) {
        const coerced = coerceImportedRow(tbl, raw);
        if (coerced) {
          tables[tbl]!.push(coerced);
          totalRows++;
        }
      }
      return { tables, totalRows };
    }

    let matchedNamedTable = false;
    for (const tbl of WORKSPACE_TABLE_KEYS) {
      if (Array.isArray(parsed[tbl])) {
        matchedNamedTable = true;
        tables[tbl] = [];
        for (const raw of parsed[tbl]) {
          const coerced = coerceImportedRow(tbl, raw);
          if (coerced) {
            tables[tbl]!.push(coerced);
            totalRows++;
          }
        }
      }
    }
    if (!matchedNamedTable) {
      const tbl = inferTableFromRow(parsed, fallbackTable);
      const coerced = coerceImportedRow(tbl, parsed);
      if (coerced) {
        tables[tbl] = [coerced];
        totalRows = 1;
      }
    }
  }

  return { tables, totalRows };
}

export function parsePastedText(
  rawText: string,
  targetTable: WorkspaceTableKey = "bookmarks"
): { tables: Partial<Record<WorkspaceTableKey, any[]>>; totalRows: number; detectedFormat: string } {
  const trimmed = rawText.replace(/^\uFEFF/, "").trim();
  if (!trimmed) {
    return { tables: {}, totalRows: 0, detectedFormat: "empty" };
  }

  // 1. JSON attempt
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      const res = parseStructuredObjectToTables(parsed, targetTable);
      return { ...res, detectedFormat: "JSON" };
    } catch {
      // Fall through to CSV/TSV
    }
  }

  const lines = splitCsvLines(trimmed);
  if (lines.length === 0) {
    return { tables: {}, totalRows: 0, detectedFormat: "empty" };
  }

  const firstLine = lines[0];
  const sep = firstLine.includes("\t") ? "\t" : ",";
  const firstCells = parseDelimitedLine(firstLine, sep);

  // Check if line 1 looks like headers vs direct URLs/Emails
  const knownHeaders = new Set([
    "_table",
    ...WORKSPACE_TABLE_KEYS.flatMap((k) => TABLE_LABELS[k].columns)
  ]);
  const hasKnownHeaders = firstCells.some((c) => knownHeaders.has(c.trim()));

  if (hasKnownHeaders && lines.length >= 2) {
    const tables: Partial<Record<WorkspaceTableKey, any[]>> = {};
    let totalRows = 0;
    for (let i = 1; i < lines.length; i++) {
      const cells = parseDelimitedLine(lines[i], sep);
      const rowObj: Record<string, any> = {};
      firstCells.forEach((col, idx) => {
        rowObj[col.trim()] = cells[idx] ?? "";
      });
      const tbl = inferTableFromRow(rowObj, targetTable);
      const coerced = coerceImportedRow(tbl, rowObj);
      if (coerced) {
        tables[tbl] = tables[tbl] || [];
        tables[tbl]!.push(coerced);
        totalRows++;
      }
    }
    return { tables, totalRows, detectedFormat: sep === "\t" ? "Excel TSV" : "CSV" };
  }

  // Fallback: line-by-line smart paste/import for URLs (bookmarks) or Email addresses (emails)
  const tables: Partial<Record<WorkspaceTableKey, any[]>> = {};
  let totalRows = 0;
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const seenEmails = new Set<string>();
  for (const line of lines) {
    const val = line.trim();
    if (!val) continue;
    if (/^https?:\/\//i.test(val)) {
      const coerced = coerceImportedRow("bookmarks", { url: val, title: val });
      if (coerced) {
        tables.bookmarks = tables.bookmarks || [];
        tables.bookmarks.push(coerced);
        totalRows++;
      }
      continue;
    }
    const lineEmails = val.match(emailRegex);
    if (lineEmails && lineEmails.length > 0) {
      for (const em of lineEmails) {
        const lowerEm = em.toLowerCase();
        if (seenEmails.has(lowerEm)) continue;
        seenEmails.add(lowerEm);
        const coerced = coerceImportedRow("emails", {
          email: lowerEm,
          notes: val !== em ? val.slice(0, 200) : undefined
        });
        if (coerced) {
          tables.emails = tables.emails || [];
          tables.emails.push(coerced);
          totalRows++;
        }
      }
    }
  }

  return { tables, totalRows, detectedFormat: "Text List" };
}

export async function parseImportedFile(
  file: File,
  fallbackTable: WorkspaceTableKey = "bookmarks"
): Promise<{ tables: Partial<Record<WorkspaceTableKey, any[]>>; totalRows: number; detectedFormat: string }> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith(".json")) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const res = parseStructuredObjectToTables(parsed, fallbackTable);
    return { ...res, detectedFormat: "JSON" };
  }

  if (
    lower.endsWith(".csv") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".tsv") ||
    lower.endsWith(".eml") ||
    lower.endsWith(".vcf") ||
    lower.endsWith(".list")
  ) {
    const text = await file.text();
    return parsePastedText(text, fallbackTable);
  }

  if (lower.endsWith(".xlsx") || lower.endsWith(".xls") || lower.endsWith(".ods")) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: "array" });
    const tables: Partial<Record<WorkspaceTableKey, any[]>> = {};
    let totalRows = 0;

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });
      const sheetLower = sheetName.trim().toLowerCase();
      const targetKey = (WORKSPACE_TABLE_KEYS as readonly string[]).includes(sheetLower)
        ? (sheetLower as WorkspaceTableKey)
        : fallbackTable;

      for (const raw of rows) {
        const tbl = inferTableFromRow(raw, targetKey);
        const coerced = coerceImportedRow(tbl, raw);
        if (coerced) {
          tables[tbl] = tables[tbl] || [];
          tables[tbl]!.push(coerced);
          totalRows++;
        }
      }

      // If no structured header matched rows (e.g. single-column sheet of raw emails), parse sheet as CSV text
      if (totalRows === 0) {
        const csvText = XLSX.utils.sheet_to_csv(sheet);
        const fallbackParsed = parsePastedText(csvText, targetKey);
        for (const k of WORKSPACE_TABLE_KEYS) {
          const list = fallbackParsed.tables[k];
          if (Array.isArray(list) && list.length > 0) {
            tables[k] = [...(tables[k] || []), ...list];
            totalRows += list.length;
          }
        }
      }
    }

    return { tables, totalRows, detectedFormat: "Excel (.xlsx)" };
  }

  // Fallback for text-like files without standard extension
  try {
    const text = await file.text();
    if (text && !text.includes("\u0000")) {
      return parsePastedText(text, fallbackTable);
    }
  } catch {
    // Ignore
  }

  throw new Error("Unsupported file format. Please upload .xlsx, .csv, .txt, or .json.");
}
