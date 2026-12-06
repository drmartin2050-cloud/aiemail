/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Bookmark, EmailContact, Folder, Tag } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import { BookmarkCard } from "../components/bookmarks/BookmarkCard";
import { EmailCard } from "../components/emails/EmailCard";
import { FreePresets } from "../components/bookmarks/FreePresets";
import { 
  Sparkles, RefreshCw, AlertTriangle, BookMarked, Mail, 
  Plus, CheckSquare, Layers, Trash2, ArrowLeft, ArrowRight, ShieldAlert, BadgeInfo
} from "lucide-react";

interface DashboardProps {
  bookmarks: Bookmark[];
  emails: EmailContact[];
  folders: Folder[];
  tags: Tag[];
  onAddBookmark: () => void;
  onAddEmail: () => void;
  setActiveSection: (sec: string) => void;
  onEditBookmark: (b: Bookmark) => void;
  onDeleteBookmark: (id: string) => void;
  onToggleBookmarkFavorite: (b: Bookmark) => void;
  onEditEmail: (e: EmailContact) => void;
  onDeleteEmail: (id: string) => void;
  onToggleEmailFavorite: (e: EmailContact) => void;
  onRecordEmailTouch: (id: string) => void;
  auditAllSavedWebsites: () => Promise<number>;
  mergeDuplicates: () => Promise<any>;
  onMoveToFolder?: (itemId: string, itemType: "bookmark" | "email", folderId: string | null) => void;
  onSmartFix?: (bookmark: Bookmark) => void;
  onRecordBookmarkVisit?: (id: string) => void;
  onAddPresetBookmark: (b: Omit<Bookmark, "id" | "createdAt" | "updatedAt" | "userId">) => Promise<any>;
  onDeleteBrokenBookmarks?: (ids?: string[], permanent?: boolean) => Promise<number>;
  onShowBrokenLinks?: () => void;
}

export function Dashboard({
  bookmarks,
  emails,
  folders,
  tags,
  onAddBookmark,
  onAddEmail,
  setActiveSection,
  onEditBookmark,
  onDeleteBookmark,
  onToggleBookmarkFavorite,
  onEditEmail,
  onDeleteEmail,
  onToggleEmailFavorite,
  onRecordEmailTouch,
  auditAllSavedWebsites,
  mergeDuplicates,
  onMoveToFolder,
  onSmartFix,
  onRecordBookmarkVisit,
  onAddPresetBookmark,
  onDeleteBrokenBookmarks,
  onShowBrokenLinks
}: DashboardProps) {
  const { t, language, dir } = useLanguage();
  const [auditing, setAuditing] = useState(false);
  const [auditReport, setAuditReport] = useState<number | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [merging, setMerging] = useState(false);
  const [mergeReport, setMergeReport] = useState<{ b: number; e: number } | null>(null);
  const [confirmDeleteBroken, setConfirmDeleteBroken] = useState(false);
  const [deletingBroken, setDeletingBroken] = useState(false);
  const [deletedBrokenReport, setDeletedBrokenReport] = useState<number | null>(null);

  const brokenLinksCount = bookmarks.filter(b => b.isBroken).length;
  const disposableCount = emails.filter(e => e.isDisposable).length;
  const favoriteCount = bookmarks.filter(b => b.favorite).length + emails.filter(e => e.favorite).length;

  const handleAuditRun = async () => {
    setAuditing(true);
    setAuditReport(null);
    setAuditError(null);
    setDeletedBrokenReport(null);
    try {
      const deadCount = await auditAllSavedWebsites();
      setAuditReport(deadCount);
    } catch (err: any) {
      setAuditError(err?.message || (language === "ar" ? "تعذر إتمام فحص الروابط الآن." : "Failed to complete URL audit."));
    } finally {
      setAuditing(false);
    }
  };

  const handleDeleteAllBroken = async (permanent: boolean = false) => {
    if (!onDeleteBrokenBookmarks) return;
    setDeletingBroken(true);
    setAuditError(null);
    try {
      const count = await onDeleteBrokenBookmarks(undefined, permanent);
      setDeletedBrokenReport(count);
      setConfirmDeleteBroken(false);
      setAuditReport(null);
    } catch (err: any) {
      setAuditError(err?.message || (language === "ar" ? "تعذر حذف الروابط المكسورة." : "Failed to delete broken links."));
    } finally {
      setDeletingBroken(false);
    }
  };

  const handleMergeRun = async () => {
    setMerging(true);
    setMergeReport(null);
    try {
      const report = await mergeDuplicates();
      setMergeReport({
        b: report?.mergedBookmarks ?? 0,
        e: report?.mergedEmails ?? 0
      });
    } catch (err: any) {
      setAuditError(err?.message || (language === "ar" ? "تعذر دمج المكررات." : "Failed to merge duplicates."));
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="space-y-6" id="dashboard_view_container">
      {/* Dynamic Alerts Center */}
      {(auditReport !== null || auditError !== null || mergeReport !== null || deletedBrokenReport !== null || brokenLinksCount > 0) && (
        <div className="space-y-3" id="dashboard_notifiers_stack">
          {auditError && (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-900/30 p-4 rounded-xl flex items-center gap-3 text-rose-800 dark:text-rose-300 text-xs font-semibold" id="audit_error_alert_strip">
              <AlertTriangle className="h-4.5 w-4.5 text-rose-500 shrink-0" />
              <span>{auditError}</span>
            </div>
          )}
          {brokenLinksCount > 0 && (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200/60 dark:border-rose-900/40 p-4 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-3 text-rose-800 dark:text-rose-300 text-xs font-semibold" id="recent_broken_alert_strip">
              <div className="flex items-center gap-3">
                <ShieldAlert className="h-4.5 w-4.5 text-rose-500 animate-pulse shrink-0" />
                <span>
                  {language === "ar"
                    ? `تم رصد عدد ${brokenLinksCount} روابط مكسورة أو غير مستجيبة. يمكنك مراجعتها أو حذفها فوراً بضغطة زر.`
                    : `Detected ${brokenLinksCount} broken or unreachable links. Review or delete them in one click.`}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap shrink-0">
                {onShowBrokenLinks && (
                  <button
                    id="btn_alert_view_broken"
                    type="button"
                    onClick={onShowBrokenLinks}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-gray-900 text-rose-700 dark:text-rose-300 hover:bg-rose-100/50 text-[11px] font-bold cursor-pointer transition"
                  >
                    {language === "ar" ? "عرض التالفة" : "View Broken"}
                  </button>
                )}

                {onDeleteBrokenBookmarks && !confirmDeleteBroken && (
                  <button
                    id="btn_alert_delete_all_broken"
                    type="button"
                    disabled={deletingBroken}
                    onClick={() => setConfirmDeleteBroken(true)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition shadow-sm"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {language === "ar"
                        ? `حذف كل التالفة (${brokenLinksCount})`
                        : `Delete All Broken (${brokenLinksCount})`}
                    </span>
                  </button>
                )}

                {onDeleteBrokenBookmarks && confirmDeleteBroken && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      id="btn_confirm_broken_trash"
                      type="button"
                      disabled={deletingBroken}
                      onClick={() => handleDeleteAllBroken(false)}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer transition"
                    >
                      {deletingBroken
                        ? (language === "ar" ? "جاري الحذف..." : "Deleting...")
                        : (language === "ar" ? "نقل للمهملات" : "Move to Trash")}
                    </button>
                    <button
                      id="btn_confirm_broken_perm"
                      type="button"
                      disabled={deletingBroken}
                      onClick={() => handleDeleteAllBroken(true)}
                      className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer transition"
                    >
                      {language === "ar" ? "حذف نهائي" : "Delete Forever"}
                    </button>
                    <button
                      id="btn_cancel_broken_delete"
                      type="button"
                      disabled={deletingBroken}
                      onClick={() => setConfirmDeleteBroken(false)}
                      className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 text-[11px] font-semibold cursor-pointer"
                    >
                      {language === "ar" ? "إلغاء" : "Cancel"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
          {deletedBrokenReport !== null && (
            <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-900/30 p-4 rounded-xl flex items-center gap-3 text-emerald-800 dark:text-emerald-400 text-xs font-semibold" id="deleted_broken_alert_strip">
              <Trash2 className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
              <span>
                {deletedBrokenReport > 0
                  ? (language === "ar"
                      ? `تم حذف ${deletedBrokenReport} من الروابط المكسورة بنجاح.`
                      : `Successfully deleted ${deletedBrokenReport} broken links.`)
                  : (language === "ar"
                      ? "لا توجد روابط مكسورة لحذفها — جميع روابطك سليمة!"
                      : "No broken links found to delete — all links are healthy!")}
              </span>
            </div>
          )}
          {auditReport !== null && (
            <div className="bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-900/30 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-indigo-805 dark:text-indigo-400 text-xs font-semibold" id="audit_success_alert_strip">
              <div className="flex items-center gap-3">
                <CheckSquare className="h-4.5 w-4.5 text-indigo-550 shrink-0" />
                <span>
                  {auditReport === 0
                    ? (language === "ar"
                        ? "اكتمل الفحص الحقيقي: جميع الروابط المحفوظة تستجيب وسليمة (0 رابط مكسور)."
                        : "Real audit complete: All saved URLs are reachable (0 broken links).")
                    : (language === "ar"
                        ? `اكتمل الفحص الحقيقي: تم اكتشاف ${auditReport} رابط معطل أو غير مستجيب.`
                        : `Real audit complete: Flagged ${auditReport} broken or unreachable links.`)}
                </span>
              </div>
              {auditReport > 0 && onDeleteBrokenBookmarks && (
                <button
                  id="btn_audit_delete_flagged"
                  type="button"
                  disabled={deletingBroken}
                  onClick={() => handleDeleteAllBroken(false)}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 self-start sm:self-auto"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>
                    {language === "ar"
                      ? `حذف المعطلة الآن (${auditReport})`
                      : `Delete Flagged (${auditReport})`}
                  </span>
                </button>
              )}
            </div>
          )}
          {mergeReport !== null && (
            <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-900/30 p-4 rounded-xl flex items-center gap-3 text-emerald-800 dark:text-emerald-400 text-xs font-semibold" id="merge_success_alert_strip">
              <Plus className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
              <span>
                {language === "ar"
                  ? `معالجة دمج الذكاء الاصطناعي تمت بالنجاح! تم دمج ${mergeReport.b} مواقع مكررة و${mergeReport.e} جهات اتصال مكررة.`
                  : `AI duplicate cleanup finished: Merged ${mergeReport.b} websites and ${mergeReport.e} email contacts.`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Grid Summary Statistics Header Layout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="dashboard_metrics_quad">
        
        {/* Metric Card: Bookmarks */}
        <div id="metric_card_bookmarks" className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 p-5 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <BookMarked className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block font-mono">{t("bookmarks")}</span>
            <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1 font-mono">{bookmarks.length}</p>
          </div>
        </div>

        {/* Metric Card: Email contacts */}
        <div id="metric_card_emails" className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 p-5 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
            <Mail className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block font-mono">{t("emails")}</span>
            <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1 font-mono">{emails.length}</p>
          </div>
        </div>

        {/* Metric Card: Folder nodes */}
        <div id="metric_card_folders" className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 p-5 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-500">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block font-mono">{t("folders")}</span>
            <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1 font-mono">{folders.length}</p>
          </div>
        </div>

        {/* Metric Card: Smart / Favorited listings */}
        <div id="metric_card_favorites" className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 p-5 rounded-2xl shadow-sm flex items-center gap-4">
          <div className="p-3 rounded-xl bg-pink-50 dark:bg-pink-950/40 text-pink-500">
            <CheckSquare className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block font-mono">{t("favorites")}</span>
            <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1 font-mono">{favoriteCount}</p>
          </div>
        </div>

      </div>

      {/* AI Automated Maintenance Hub Panel */}
      <section id="maintenance_hub_card" className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 mb-2">
          <Sparkles className="h-5 w-5 animate-pulse" />
          <h2 className="font-sans font-bold text-base tracking-tight text-gray-950 dark:text-white">
            {language === "ar" ? "لوحة الأدوات الذكية والصيانة للذكاء الاصطناعي" : "AI Diagnostics & Smart Operations Center"}
          </h2>
        </div>
        <p className="text-gray-500 dark:text-gray-400 text-xs font-sans leading-relaxed">
          {language === "ar" 
            ? "قم بتشغيل الفحص التلقائي ودمج جهات الاتصال وإصلاح الروابط التالفة وتنظيم مساحتك بضغطة زر واحدة بمساعدة خوارزميات الذكاء الاصطناعي." 
            : "Trigger instant webpage connection audits, locate double duplicate profiles, and optimize tags with high-performance automated tools."}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5" id="maintenance_actions_row">
          {/* Action 1: Link diagnostics */}
          <button
            id="btn_run_website_audit"
            onClick={handleAuditRun}
            disabled={auditing}
            className="flex items-center justify-between p-4 rounded-xl border border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer text-right transition"
          >
            <div className="min-w-0 pr-2">
              <h4 className="font-bold text-xs text-gray-900 dark:text-white font-sans">{t("auditTool")}</h4>
              <p className="text-[10px] text-gray-400 font-sans mt-0.5">{t("auditToolDesc")}</p>
            </div>
            <div className="p-2 bg-amber-50 dark:bg-amber-950/20 text-amber-600 rounded-lg shrink-0">
              <AlertTriangle className={`h-4 w-4 ${auditing ? "animate-spin" : ""}`} />
            </div>
          </button>

          {/* Action 2: Clean broken links */}
          {onDeleteBrokenBookmarks && (
            <button
              id="btn_clean_broken_links_tool"
              type="button"
              disabled={auditing || deletingBroken}
              onClick={() => {
                if (brokenLinksCount > 0) {
                  setConfirmDeleteBroken(true);
                } else {
                  handleAuditRun();
                }
              }}
              className="flex items-center justify-between p-4 rounded-xl border border-rose-100 dark:border-rose-900/40 bg-rose-50/25 dark:bg-rose-950/10 hover:bg-rose-50/60 dark:hover:bg-rose-950/25 cursor-pointer text-right transition"
            >
              <div className="min-w-0 pr-2">
                <h4 className="font-bold text-xs text-rose-700 dark:text-rose-400 font-sans">
                  {language === "ar" ? "حذف الروابط المكسورة" : "Delete Broken Links"}
                </h4>
                <p className="text-[10px] text-gray-500 font-sans mt-0.5">
                  {brokenLinksCount > 0
                    ? (language === "ar"
                        ? `يوجد ${brokenLinksCount} روابط مكسورة جاهزة للحذف`
                        : `${brokenLinksCount} broken links ready to delete`)
                    : (language === "ar"
                        ? "افحص الروابط واكتشف أي رابط بايظ لحذفه"
                        : "Scan URLs and clear any unreachable link")}
                </p>
              </div>
              <div className="p-2 bg-rose-600 text-white rounded-lg shrink-0">
                <Trash2 className="h-4 w-4" />
              </div>
            </button>
          )}

          {/* Action 3: Duplicate merging */}
          <button
            id="btn_run_duplicate_merge"
            onClick={handleMergeRun}
            disabled={merging}
            className="flex items-center justify-between p-4 rounded-xl border border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer text-right transition"
          >
            <div className="min-w-0 pr-2">
              <h4 className="font-bold text-xs text-gray-900 dark:text-white font-sans">دمج المكررات التلقائي</h4>
              <p className="text-[10px] text-gray-400 font-sans mt-0.5">البحث التلقائي والدمج للروابط والاتصالات</p>
            </div>
            <div className="p-2 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 rounded-lg shrink-0">
              <RefreshCw className={`h-4 w-4 ${merging ? "animate-spin" : ""}`} />
            </div>
          </button>

          {/* Action 4: Quick smart insert */}
          <button
            id="btn_add_smart_bookmark_shortcut"
            onClick={onAddBookmark}
            className="flex items-center justify-between p-4 rounded-xl border border-indigo-100/60 dark:border-indigo-950 bg-indigo-50/10 dark:bg-indigo-950/20 hover:bg-indigo-50/30 text-right transition cursor-pointer"
          >
            <div className="min-w-0 pr-2">
              <h4 className="font-bold text-xs text-indigo-700 dark:text-indigo-400 font-sans">إضافة رابط بالذكاء الاصطناعي</h4>
              <p className="text-[10px] text-gray-500 font-sans mt-0.5">حلل الصفحة وجلب المعطيات تلقائياً وبسرعة</p>
            </div>
            <div className="p-2 bg-indigo-600 text-white rounded-lg shrink-0">
              <Plus className="h-4 w-4" />
            </div>
          </button>
        </div>
      </section>

      {/* QUICK PRESETS COMPONENT CARD */}
      <FreePresets
        bookmarks={bookmarks}
        onAddPresetBookmark={onAddPresetBookmark}
      />

      {/* QUICK STATS & PRODUCTIVITY PATTERNS WIDGET */}
      <section id="dashboard_quick_stats_widget" className="bg-gradient-to-br from-indigo-50/40 via-white to-emerald-50/10 dark:from-gray-900 dark:via-gray-900 dark:to-emerald-950/10 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 border-b border-gray-150/40 dark:border-gray-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
              <Sparkles className="h-5 w-5 animate-spin-slow" />
              <h2 className="font-sans font-bold text-base text-gray-950 dark:text-white">
                {language === "ar" ? "إحصائيات سريعة وأنماط الإنتاجية اليومية ✨" : "Quick Stats & Daily Productivity Patterns ✨"}
              </h2>
            </div>
            <p className="text-[11px] text-gray-450 dark:text-gray-450 font-sans mt-0.5">
              {language === "ar" ? "تحليل مبني على تكرار زيارة مواقعك المفضلة وأنشط اتصالات البريد الإلكتروني الفعالة." : "High-level diagnostic overview showing your most heavily visited web nodes and active contact threads."}
            </p>
          </div>
          
          <div className="flex items-center gap-1.5 self-start md:self-auto">
            <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-150/20 px-2.5 py-1 rounded-md">
              {language === "ar" ? "تحليل فوري للمنصة" : "Realtime Platform Analytics"}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Column 1: Most Frequently Visited Bookmarks */}
          <div className="space-y-3" id="stats_frequent_bookmarks_col">
            <h4 className="text-xs font-black uppercase text-gray-450 dark:text-gray-450 font-sans flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 bg-indigo-500 rounded-full"></span>
              {language === "ar" ? "المواقع الأكثر زيارة 🌟" : "Top Visited Bookmarks 🌟"}
            </h4>

            <div className="space-y-2">
              {bookmarks.filter(b => (b.visitCount || 0) > 0).length === 0 ? (
                <div className="text-center py-6 bg-gray-50/50 dark:bg-gray-850/10 rounded-xl border border-gray-150/70 border-dashed">
                  <p className="text-[11px] text-gray-400 italic">
                    {language === "ar" ? "ابدأ بزيارة المواقع لتوليد التحليلات!" : "Start visiting links to track analytics!"}
                  </p>
                </div>
              ) : (
                bookmarks
                  .slice()
                  .sort((a, b) => (b.visitCount || 0) - (a.visitCount || 0))
                  .slice(0, 3)
                  .map((b, idx) => (
                    <div 
                      key={b.id} 
                      className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-gray-955 border border-gray-150/40 dark:border-gray-800 shadow-sm hover:border-indigo-150 dark:hover:border-indigo-900/60 transition group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[11px] font-sans font-bold text-gray-45 w-4 shrink-0">
                          #{idx + 1}
                        </span>
                        {b.faviconUrl ? (
                          <img src={b.faviconUrl} alt="" referrerPolicy="no-referrer" className="h-5 w-5 rounded object-cover shrink-0" />
                        ) : (
                          <div className="p-1 rounded bg-gray-50 dark:bg-gray-800 text-indigo-500 shrink-0">
                            <BookMarked className="h-3 w-3" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 dark:text-white truncate" title={b.title}>
                            {b.title || b.url}
                          </p>
                          <p className="text-[10px] text-gray-400 truncate max-w-[200px]" title={b.url}>
                            {b.url}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-350 bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-full font-mono">
                          {b.visitCount || 0} {language === "ar" ? "زيارات" : "visits"}
                        </span>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>

          {/* Column 2: Active Email Threads */}
          <div className="space-y-3" id="stats_active_emails_col">
            <h4 className="text-xs font-black uppercase text-gray-450 dark:text-gray-450 font-sans flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full"></span>
              {language === "ar" ? "الاتصالات البريدية الأكثر تفاعلاً 📧" : "Active Email Threads 📧"}
            </h4>

            <div className="space-y-2">
              {emails.filter(e => (e.communicationCount || 0) > 0).length === 0 ? (
                <div className="text-center py-6 bg-gray-50/50 dark:bg-gray-850/10 rounded-xl border border-gray-150/70 border-dashed">
                  <p className="text-[11px] text-gray-400 italic">
                    {language === "ar" ? "لا اتصالات مسجلة بعد. استخدم 'تسجيل التواصل' لتبدأ!" : "No logged touchpoints. Click record interaction on contacts!"}
                  </p>
                </div>
              ) : (
                emails
                  .slice()
                  .sort((a, b) => (b.communicationCount || 0) - (a.communicationCount || 0))
                  .slice(0, 3)
                  .map((e, idx) => (
                    <div 
                      key={e.id} 
                      className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-gray-955 border border-gray-150/40 dark:border-gray-800 shadow-sm hover:border-emerald-150 dark:hover:border-emerald-900/60 transition group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[11px] font-sans font-bold text-gray-45 w-4 shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-gray-900 dark:text-white truncate" title={e.name || e.email}>
                            {e.name || e.email.split("@")[0]}
                          </p>
                          <p className="text-[10px] text-gray-400 truncate max-w-[200px]" title={e.email}>
                            {e.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-350 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded-full font-mono">
                          {e.communicationCount || 0} {language === "ar" ? "تواصل" : "pings"}
                        </span>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Double Deck Grid: Recent websites vs. Recent Contacts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="dashboard_recent_split_decks">
        
        {/* RECENT WEBSITES FEED */}
        <section className="space-y-4" id="recent_bookmarks_sec">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-2">
            <h3 className="font-sans font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
              <BookMarked className="h-4.5 w-4.5 text-indigo-500" />
              {t("recentBookmarks")}
            </h3>
            <button
              id="btn_nav_all_bookmarks"
              onClick={() => setActiveSection("bookmarks")}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              <span>{t("all")}</span>
              {language === "ar" ? <ArrowLeft className="h-3 w-3" /> : <ArrowRight className="h-3 w-3" />}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" id="recent_bookmarks_grid">
            {bookmarks.length === 0 ? (
              <div className="col-span-2 text-center py-8 bg-gray-50/50 dark:bg-gray-850/20 rounded-2xl border border-gray-150/40 border-dashed" id="empty_grid_b">
                <p className="text-xs text-gray-400 italic">{t("noFolder")}</p>
              </div>
            ) : (
              bookmarks.slice(0, 4).map((b) => (
                <BookmarkCard
                  key={b.id}
                  bookmark={b}
                  onEdit={onEditBookmark}
                  onDelete={onDeleteBookmark}
                  onToggleFavorite={onToggleBookmarkFavorite}
                  folders={folders}
                  onMoveToFolder={onMoveToFolder}
                  onSmartFix={onSmartFix}
                  onVisit={onRecordBookmarkVisit}
                />
              ))
            )}
          </div>
        </section>

        {/* RECENT CONTACTS FEED */}
        <section className="space-y-4" id="recent_contact_sec">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-2">
            <h3 className="font-sans font-bold text-base text-gray-900 dark:text-white flex items-center gap-2">
              <Mail className="h-4.5 w-4.5 text-emerald-500" />
              {t("recentEmails")}
            </h3>
            <button
              id="btn_nav_all_emails"
              onClick={() => setActiveSection("emails")}
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              <span>{t("all")}</span>
              {language === "ar" ? <ArrowLeft className="h-3 w-3" /> : <ArrowRight className="h-3 w-3" />}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" id="recent_emails_grid">
            {emails.length === 0 ? (
              <div className="col-span-2 text-center py-8 bg-gray-50/50 dark:bg-gray-850/20 rounded-2xl border border-gray-150/40 border-dashed" id="empty_grid_e">
                <p className="text-xs text-gray-400 italic">لا توجد اتصالات محفوظة</p>
              </div>
            ) : (
              emails.slice(0, 4).map((e) => (
                <EmailCard
                  key={e.id}
                  contact={e}
                  onEdit={onEditEmail}
                  onDelete={onDeleteEmail}
                  onToggleFavorite={onToggleEmailFavorite}
                  onRecordTouch={onRecordEmailTouch}
                  folders={folders}
                  onMoveToFolder={onMoveToFolder}
                />
              ))
            )}
          </div>
        </section>

      </div>
    </div>
  );
}
