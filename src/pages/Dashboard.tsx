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
  onAddPresetBookmark: (b: Omit<Bookmark, "id" | "createdAt" | "updatedAt" | "userId">) => Promise<any>;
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
  onAddPresetBookmark
}: DashboardProps) {
  const { t, language, dir } = useLanguage();
  const [auditing, setAuditing] = useState(false);
  const [auditReport, setAuditReport] = useState<number | null>(null);
  const [merging, setMerging] = useState(false);
  const [mergeReport, setMergeReport] = useState<{ b: number; e: number } | null>(null);

  const brokenLinksCount = bookmarks.filter(b => b.isBroken).length;
  const disposableCount = emails.filter(e => e.isDisposable).length;
  const favoriteCount = bookmarks.filter(b => b.favorite).length + emails.filter(e => e.favorite).length;

  const handleAuditRun = async () => {
    setAuditing(true);
    setAuditReport(null);
    try {
      const deadCount = await auditAllSavedWebsites();
      setAuditReport(deadCount);
    } catch (err) {
      console.error(err);
    } finally {
      setAuditing(false);
    }
  };

  const handleMergeRun = async () => {
    setMerging(true);
    setMergeReport(null);
    try {
      const report = await mergeDuplicates();
      setMergeReport({
        b: report.mergedBookmarksCount,
        e: report.mergedEmailsCount
      });
    } catch (err) {
      console.error(err);
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="space-y-6" id="dashboard_view_container">
      {/* Dynamic Alerts Center */}
      {(auditReport !== null || mergeReport !== null || brokenLinksCount > 0) && (
        <div className="space-y-3" id="dashboard_notifiers_stack">
          {brokenLinksCount > 0 && (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-900/30 p-4 rounded-xl flex items-center gap-3 text-rose-800 dark:text-rose-300 text-xs font-semibold" id="recent_broken_alert_strip">
              <ShieldAlert className="h-4.5 w-4.5 text-rose-500 animate-pulse shrink-0" />
              <span>
                {language === "ar"
                  ? `تنبيه أمني: تم رصد عدد ${brokenLinksCount} روابط تالفة أو غير مستجيبة في حزمتك. ينصح بحذفها أو تعديلها!`
                  : `Security Alert: Detected ${brokenLinksCount} dead or unreachable links. Run a health audit to clear them!`}
              </span>
            </div>
          )}
          {auditReport !== null && (
            <div className="bg-indigo-50 dark:bg-indigo-950/20 border border-indigo-200/50 dark:border-indigo-900/30 p-4 rounded-xl flex items-center gap-3 text-indigo-805 dark:text-indigo-400 text-xs font-semibold" id="audit_success_alert_strip">
              <CheckSquare className="h-4.5 w-4.5 text-indigo-550 shrink-0" />
              <span>
                {language === "ar"
                  ? `أكتمل التدقيق الشامل بالنجاح: تم تصنيف عدد ${auditReport} موقع معطل.`
                  : `Audit completed successfully: Flagged ${auditReport} broken web addresses.`}
              </span>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mt-5" id="maintenance_actions_row">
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
            <div className="p-2 bg-rose-50 dark:bg-rose-950/20 text-rose-600 rounded-lg shrink-0">
              <AlertTriangle className={`h-4 w-4 ${auditing ? "animate-spin" : ""}`} />
            </div>
          </button>

          {/* Action 2: Duplicate merging */}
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

          {/* Action 3: Quick smart insert */}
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
