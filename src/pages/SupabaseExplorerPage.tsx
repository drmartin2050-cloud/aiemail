/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Bookmark, EmailContact, Folder, Tag, AIPrompt, ApiToken } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import { SupabaseWorkspaceState } from "../hooks/useWorkspace";
import { trackedFetch } from "../services/telemetry";
import {
  Database,
  RefreshCw,
  Upload,
  Download,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Search,
  Eye,
  X,
  Code2,
  ShieldCheck,
  KeyRound,
  Copy,
  Check
} from "lucide-react";

type TableKey = "bookmarks" | "emails" | "folders" | "tags" | "prompts" | "tokens";

const TABLES: Array<{ key: TableKey; labelAr: string; labelEn: string }> = [
  { key: "bookmarks", labelAr: "المواقع والروابط", labelEn: "Bookmarks" },
  { key: "emails", labelAr: "الإيميلات", labelEn: "Emails" },
  { key: "folders", labelAr: "المجلدات", labelEn: "Folders" },
  { key: "tags", labelAr: "الوسوم", labelEn: "Tags" },
  { key: "prompts", labelAr: "البرومبتات", labelEn: "Prompts" },
  { key: "tokens", labelAr: "التوكينات والمفاتيح", labelEn: "Tokens" }
];

interface SupabaseExplorerPageProps {
  effectiveUserId: string;
  tokens: ApiToken[];
  bookmarks: Bookmark[];
  emails: EmailContact[];
  folders: Folder[];
  tags: Tag[];
  prompts: AIPrompt[];
  supabaseState: SupabaseWorkspaceState;
  onRefreshStatus: () => Promise<SupabaseWorkspaceState | null>;
  onPushAll: () => Promise<Record<string, number>>;
  onPullAll: (allUsers?: boolean) => Promise<Record<string, any[]>>;
  onSaveToken: (t: Partial<ApiToken>) => Promise<any>;
  onNavigateToSection: (sec: string) => void;
}

export function SupabaseExplorerPage({
  effectiveUserId,
  tokens,
  bookmarks,
  emails,
  folders,
  tags,
  prompts,
  supabaseState,
  onRefreshStatus,
  onPushAll,
  onPullAll,
  onSaveToken,
  onNavigateToSection
}: SupabaseExplorerPageProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";

  const savedSbToken = tokens.find((tk) => tk.provider === "supabase" && tk.baseUrl);
  const [sbUrlInput, setSbUrlInput] = useState(savedSbToken?.baseUrl || "");
  const [sbKeyInput, setSbKeyInput] = useState(savedSbToken?.tokenValue || "");

  const [activeTable, setActiveTable] = useState<TableKey>("bookmarks");
  const [allUsers, setAllUsers] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [remoteTables, setRemoteTables] = useState<Record<TableKey, any[]>>({
    bookmarks: [],
    emails: [],
    folders: [],
    tags: [],
    prompts: [],
    tokens: []
  });
  const [remoteErrors, setRemoteErrors] = useState<Record<string, string>>({});
  const [loadingRows, setLoadingRows] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [inspectRow, setInspectRow] = useState<Record<string, any> | null>(null);
  const [sqlOpen, setSqlOpen] = useState(false);
  const [schemaSql, setSchemaSql] = useState("");
  const [copiedSql, setCopiedSql] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selfTestResults, setSelfTestResults] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    if (savedSbToken && !sbUrlInput && !sbKeyInput) {
      setSbUrlInput(savedSbToken.baseUrl || "");
      setSbKeyInput(savedSbToken.tokenValue || "");
    }
  }, [savedSbToken, sbUrlInput, sbKeyInput]);

  const sbUrlRef = React.useRef(sbUrlInput);
  sbUrlRef.current = sbUrlInput;
  const sbKeyRef = React.useRef(sbKeyInput);
  sbKeyRef.current = sbKeyInput;

  const buildHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (sbUrlRef.current.trim()) h["x-supabase-url"] = sbUrlRef.current.trim();
    if (sbKeyRef.current.trim()) h["x-supabase-key"] = sbKeyRef.current.trim();
    return h;
  }, []);

  const fetchLiveSupabaseRows = useCallback(async () => {
    setLoadingRows(true);
    setNotice(null);
    try {
      const resp = await trackedFetch(
        "/api/supabase/pull",
        {
          method: "POST",
          headers: buildHeaders(),
          body: JSON.stringify({
            userId: effectiveUserId,
            allUsers,
            supabaseUrl: sbUrlRef.current.trim() || undefined,
            supabaseKey: sbKeyRef.current.trim() || undefined
          })
        },
        "storage"
      );
      const ct = resp.headers.get("content-type") || "";
      if (!ct.includes("application/json")) {
        throw new Error(isAr ? "نقطة الخادم غير متوفرة حالياً." : "Backend endpoint returned non-JSON.");
      }
      const data = await resp.json();
      if (!resp.ok && !data.tables) {
        throw new Error(data.error || "Failed to query Supabase");
      }
      const tbls = data.tables || {};
      setRemoteTables({
        bookmarks: Array.isArray(tbls.bookmarks) ? tbls.bookmarks : [],
        emails: Array.isArray(tbls.emails) ? tbls.emails : [],
        folders: Array.isArray(tbls.folders) ? tbls.folders : [],
        tags: Array.isArray(tbls.tags) ? tbls.tags : [],
        prompts: Array.isArray(tbls.prompts) ? tbls.prompts : [],
        tokens: Array.isArray(tbls.tokens) ? tbls.tokens : []
      });
      setRemoteErrors(data.errors || {});
      await onRefreshStatus();
    } catch (err: any) {
      setNotice({
        ok: false,
        text: err?.message || (isAr ? "تعذر قراءة بيانات Supabase مباشرة." : "Could not load live Supabase records.")
      });
    } finally {
      setLoadingRows(false);
    }
  }, [effectiveUserId, allUsers, buildHeaders, onRefreshStatus, isAr]);

  useEffect(() => {
    fetchLiveSupabaseRows();
  }, [fetchLiveSupabaseRows]);

  const handleSaveSupabaseCreds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbUrlInput.trim() || !sbKeyInput.trim()) {
      setNotice({ ok: false, text: isAr ? "أدخل رابط Supabase ومفتاح API أولاً." : "Enter both Supabase URL and Key." });
      return;
    }
    setBusyAction("save_creds");
    try {
      await onSaveToken({
        id: savedSbToken?.id,
        name: savedSbToken?.name || "Supabase Primary DB",
        provider: "supabase",
        baseUrl: sbUrlInput.trim(),
        tokenValue: sbKeyInput.trim(),
        environment: "production",
        isActive: true
      });
      setNotice({ ok: true, text: isAr ? "تم حفظ بيانات الاتصال بـ Supabase وربطها بالخزنة." : "Supabase credentials saved." });
      await fetchLiveSupabaseRows();
    } catch (err: any) {
      setNotice({ ok: false, text: err?.message || "Failed to save credentials" });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePushAll = async () => {
    setBusyAction("push");
    setNotice(null);
    try {
      const counts = await onPushAll();
      const total = Object.values(counts || {}).reduce((acc, n) => acc + Number(n || 0), 0);
      setNotice({
        ok: true,
        text: isAr ? `تم رفع ومزامنة ${total} سجل إلى جداول Supabase بنجاح.` : `Synced ${total} records to Supabase.`
      });
      await fetchLiveSupabaseRows();
    } catch (err: any) {
      setNotice({ ok: false, text: err?.message || "Push failed" });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePullIntoLocal = async () => {
    setBusyAction("pull_sync");
    setNotice(null);
    try {
      await onPullAll(allUsers);
      setNotice({
        ok: true,
        text: isAr ? "تم سحب ودمج السجلات من Supabase إلى مساحتك المحلية بنجاح." : "Pulled records from Supabase into workspace."
      });
      await fetchLiveSupabaseRows();
    } catch (err: any) {
      setNotice({ ok: false, text: err?.message || "Pull failed" });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunSelfTest = async () => {
    setBusyAction("self_test");
    setNotice(null);
    try {
      const resp = await trackedFetch(
        "/api/supabase/self-test",
        {
          method: "POST",
          headers: buildHeaders(),
          body: JSON.stringify({
            userId: effectiveUserId,
            supabaseUrl: sbUrlInput.trim() || undefined,
            supabaseKey: sbKeyInput.trim() || undefined
          })
        },
        "storage"
      );
      const data = await resp.json();
      setSelfTestResults(data.results || null);
      setNotice({
        ok: Boolean(data.ok),
        text: data.ok
          ? isAr
            ? "✅ نجح اختبار القراءة والكتابة والحذف في جميع الجداول الـ 6!"
            : "✅ Read/Write/Delete passed on all 6 tables!"
          : data.error || (isAr ? "⚠️ بعض الجداول لم تجتز الاختبار — راجع التفاصيل." : "⚠️ Some tables failed self-test.")
      });
      await fetchLiveSupabaseRows();
    } catch (err: any) {
      setNotice({ ok: false, text: err?.message || "Self-test failed" });
    } finally {
      setBusyAction(null);
    }
  };

  const handleOpenSql = async () => {
    try {
      const resp = await fetch("/api/supabase/schema-sql");
      const text = await resp.text();
      setSchemaSql(text);
      setSqlOpen(true);
    } catch {
      setNotice({ ok: false, text: isAr ? "تعذر تحميل كود SQL." : "Could not load SQL schema." });
    }
  };

  const handleDeleteSupabaseRow = async (table: TableKey, id: string) => {
    setBusyAction(`del_${id}`);
    try {
      const resp = await trackedFetch(
        "/api/supabase/delete-row",
        {
          method: "POST",
          headers: buildHeaders(),
          body: JSON.stringify({
            table,
            id,
            userId: effectiveUserId,
            supabaseUrl: sbUrlInput.trim() || undefined,
            supabaseKey: sbKeyInput.trim() || undefined
          })
        },
        "storage"
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        throw new Error(data.error || "Delete failed");
      }
      setConfirmDeleteId(null);
      setNotice({ ok: true, text: isAr ? "تم حذف السجل من Supabase مباشرة." : "Row deleted from Supabase." });
      await fetchLiveSupabaseRows();
    } catch (err: any) {
      setNotice({ ok: false, text: err?.message || "Delete failed" });
    } finally {
      setBusyAction(null);
    }
  };

  const currentRows = useMemo(() => {
    const list = remoteTables[activeTable] || [];
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase().trim();
    return list.filter((row) => JSON.stringify(row).toLowerCase().includes(q));
  }, [remoteTables, activeTable, searchQuery]);

  const localCounts: Record<TableKey, number> = {
    bookmarks: bookmarks.length,
    emails: emails.length,
    folders: folders.length,
    tags: tags.length,
    prompts: prompts.length,
    tokens: tokens.length
  };

  return (
    <div className="space-y-6" id="supabase_explorer_page">
      {/* Header */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-teal-600 text-white shadow-sm">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-gray-900 dark:text-white font-sans">
                {isAr ? "مستكشف قاعدة بيانات سبيس المباشر (Supabase)" : "Live Supabase Database Explorer"}
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {isAr
                  ? "اعرض البيانات المسجلة فعلياً داخل Supabase وتحكم فيها مباشرة دون الحاجة لفتح لوحة Supabase."
                  : "Inspect and manage live records stored inside Supabase without leaving the workspace."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span
            className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 border ${
              supabaseState.connected
                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900"
                : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${supabaseState.connected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"}`} />
            <span>
              {supabaseState.connected
                ? isAr
                  ? "متصل بـ Supabase"
                  : "Supabase Connected"
                : isAr
                ? "بانتظار الربط أو فحص الاتصال"
                : "Not Connected"}
            </span>
          </span>

          <button
            type="button"
            onClick={handleOpenSql}
            className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1.5 cursor-pointer"
          >
            <Code2 className="h-3.5 w-3.5 text-teal-600" />
            <span>{isAr ? "كود SQL للجداول" : "SQL Schema"}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateToSection("data_hub")}
            className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
          >
            {isAr ? "مركز النسخ والتصدير" : "Data Hub"}
          </button>
        </div>
      </div>

      {/* Inline Credentials if missing / quick override */}
      <form
        onSubmit={handleSaveSupabaseCreds}
        className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-gray-800 dark:text-gray-200">
            <KeyRound className="h-4 w-4 text-teal-600" />
            <span>
              {isAr
                ? `إعدادات ربط Supabase (معرّف المستخدم الحالي: ${effectiveUserId})`
                : `Supabase Connection (Active User ID: ${effectiveUserId})`}
            </span>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-gray-600 dark:text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={allUsers}
              onChange={(e) => setAllUsers(e.target.checked)}
              className="rounded border-gray-300 text-teal-600"
            />
            <span>{isAr ? "عرض سجلات كل المستخدمين" : "Show all users"}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <input
            type="text"
            dir="ltr"
            value={sbUrlInput}
            onChange={(e) => setSbUrlInput(e.target.value)}
            placeholder="https://your-project.supabase.co (أو اتركه فارغاً إذا مضبوط في متغيرات الخادم)"
            className="md:col-span-5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 text-xs font-mono text-gray-900 dark:text-white"
          />
          <input
            type="password"
            dir="ltr"
            value={sbKeyInput}
            onChange={(e) => setSbKeyInput(e.target.value)}
            placeholder="Supabase Service Role / Anon Key"
            className="md:col-span-5 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 text-xs font-mono text-gray-900 dark:text-white"
          />
          <button
            type="submit"
            disabled={busyAction === "save_creds"}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer transition"
          >
            {isAr ? "حفظ واتصال" : "Save & Connect"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={loadingRows}
            onClick={fetchLiveSupabaseRows}
            className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingRows ? "animate-spin" : ""}`} />
            <span>{isAr ? "قراءة مباشرة من Supabase" : "Fetch Live Tables"}</span>
          </button>

          <button
            type="button"
            disabled={busyAction === "push"}
            onClick={handlePushAll}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{busyAction === "push" ? "..." : isAr ? "رفع كل البيانات إلى Supabase" : "Push All to Supabase"}</span>
          </button>

          <button
            type="button"
            disabled={busyAction === "pull_sync"}
            onClick={handlePullIntoLocal}
            className="px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? "سحب وحفظ في مساحتي" : "Pull & Merge Locally"}</span>
          </button>

          <button
            type="button"
            disabled={busyAction === "self_test"}
            onClick={handleRunSelfTest}
            className="px-3.5 py-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{busyAction === "self_test" ? "..." : isAr ? "اختبار الجداول الـ 6" : "Run 6-Table Self Test"}</span>
          </button>
        </div>
      </form>

      {notice && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            notice.ok
              ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300"
              : "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer px-1">
            ✕
          </button>
        </div>
      )}

      {selfTestResults && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {TABLES.map((tbl) => {
            const res = selfTestResults[tbl.key];
            if (!res) return null;
            const passed = res.exists && res.writeOk && res.readOk && res.deleteOk;
            return (
              <div
                key={tbl.key}
                className={`p-3 rounded-xl border text-xs ${
                  passed
                    ? "bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900"
                    : "bg-rose-50/60 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900"
                }`}
              >
                <div className="font-bold text-gray-900 dark:text-white">{isAr ? tbl.labelAr : tbl.labelEn}</div>
                <div className="text-[10px] font-mono mt-1 text-gray-600 dark:text-gray-300">
                  {passed ? `OK (${res.latencyMs}ms)` : res.error || "Failed"}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Table Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABLES.map((tbl) => {
          const remoteCount = (remoteTables[tbl.key] || []).length;
          const localCount = localCounts[tbl.key] ?? 0;
          const isActive = activeTable === tbl.key;
          return (
            <button
              key={tbl.key}
              type="button"
              onClick={() => setActiveTable(tbl.key)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 border transition cursor-pointer ${
                isActive
                  ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                  : "bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              <span>{isAr ? tbl.labelAr : tbl.labelEn}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                  isActive ? "bg-white/20 text-white" : "bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300"
                }`}
                title={isAr ? `في Supabase: ${remoteCount} | محلياً: ${localCount}` : `Supabase: ${remoteCount} | Local: ${localCount}`}
              >
                {remoteCount} / {localCount}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Table Viewer */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-bold text-gray-700 dark:text-gray-300">
            {isAr
              ? `الجدول النشط: ${activeTable} (${currentRows.length} سجل معروض من Supabase)`
              : `Active Table: ${activeTable} (${currentRows.length} live rows)`}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="h-3.5 w-3.5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isAr ? "بحث داخل بيانات الجدول..." : "Filter live rows..."}
              className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 text-xs"
            />
          </div>
        </div>

        {remoteErrors[activeTable] && (
          <div className="p-3 bg-rose-50 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 font-semibold">
            {remoteErrors[activeTable]}
          </div>
        )}

        <div className="overflow-x-auto">
          {loadingRows ? (
            <div className="py-12 text-center text-xs text-gray-400">
              {isAr ? "جاري جلب السجلات الحية من Supabase..." : "Fetching live Supabase rows..."}
            </div>
          ) : currentRows.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-400 space-y-2">
              <p>
                {isAr
                  ? "لا توجد سجلات مطابقة داخل هذا الجدول في Supabase حالياً."
                  : "No matching rows stored in this Supabase table."}
              </p>
              {localCounts[activeTable] > 0 && (
                <button
                  type="button"
                  onClick={handlePushAll}
                  className="px-3.5 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold cursor-pointer"
                >
                  {isAr ? "رفع بياناتك المحلية إلى Supabase الآن" : "Push local records to Supabase"}
                </button>
              )}
            </div>
          ) : (
            <table className="w-full text-right text-xs">
              <thead className="bg-gray-50 dark:bg-gray-950 text-[10px] uppercase text-gray-500 border-b border-gray-100 dark:border-gray-800">
                <tr>
                  <th className="px-4 py-3 font-bold">ID</th>
                  <th className="px-4 py-3 font-bold">{isAr ? "الاسم / العنوان" : "Title / Name"}</th>
                  <th className="px-4 py-3 font-bold">{isAr ? "المحتوى / القيمة" : "Details"}</th>
                  <th className="px-4 py-3 font-bold">{isAr ? "التحديث" : "Updated"}</th>
                  <th className="px-4 py-3 font-bold text-center">{isAr ? "إجراءات" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {currentRows.map((row) => {
                  const primaryTitle =
                    row.title || row.name || row.titleAr || row.titleEn || row.email || row.id;
                  const secondaryDetail =
                    row.url || row.email || row.provider || row.type || row.color || row.targetProvider || "";
                  return (
                    <tr key={`${row.userId || ""}_${row.id}`} className="hover:bg-gray-50/70 dark:hover:bg-gray-800/40">
                      <td className="px-4 py-3 font-mono text-[10px] text-gray-400 max-w-[120px] truncate" title={row.id}>
                        {row.id}
                      </td>
                      <td className="px-4 py-3 font-bold text-gray-900 dark:text-white max-w-[220px] truncate">
                        {primaryTitle}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-gray-600 dark:text-gray-300 max-w-[260px] truncate">
                        {secondaryDetail}
                      </td>
                      <td className="px-4 py-3 font-mono text-[10px] text-gray-400">
                        {row.updatedAt ? String(row.updatedAt).slice(0, 10) : row.createdAt ? String(row.createdAt).slice(0, 10) : "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInspectRow(row)}
                            className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                            title={isAr ? "عرض كامل السجل" : "Inspect JSON"}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>

                          {confirmDeleteId === row.id ? (
                            <>
                              <button
                                type="button"
                                disabled={busyAction === `del_${row.id}`}
                                onClick={() => handleDeleteSupabaseRow(activeTable, row.id)}
                                className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                              >
                                {isAr ? "تأكيد" : "Confirm"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 rounded border border-gray-200 dark:border-gray-700 text-[10px] cursor-pointer"
                              >
                                {isAr ? "إلغاء" : "Cancel"}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(row.id)}
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              title={isAr ? "حذف من Supabase" : "Delete from Supabase"}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* JSON Row Inspector Modal */}
      {inspectRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col shadow-2xl">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                {isAr ? "تفاصيل السجل من Supabase" : "Supabase Record Payload"}
              </h3>
              <button type="button" onClick={() => setInspectRow(null)} className="text-gray-400 hover:text-gray-700 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre dir="ltr" className="p-4 text-xs font-mono overflow-auto text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-950 flex-1">
              {JSON.stringify(inspectRow, null, 2)}
            </pre>
          </div>
        </div>
      )}

      {/* SQL Schema Modal */}
      {sqlOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl w-full max-w-3xl max-h-[82vh] flex flex-col shadow-2xl">
            <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                {isAr ? "كود إنشاء جداول Supabase SQL" : "Supabase Tables SQL Schema"}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(schemaSql);
                    setCopiedSql(true);
                    setTimeout(() => setCopiedSql(false), 2000);
                  }}
                  className="px-3 py-1 rounded-lg bg-teal-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedSql ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedSql ? (isAr ? "تم النسخ" : "Copied") : isAr ? "نسخ SQL" : "Copy SQL"}</span>
                </button>
                <button type="button" onClick={() => setSqlOpen(false)} className="text-gray-400 hover:text-gray-700 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <pre dir="ltr" className="p-4 text-xs font-mono overflow-auto text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-950 flex-1">
              {schemaSql}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
