/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { 
  Download, Clock, CheckCircle, AlertTriangle, X, ShieldAlert, FileJson, 
  RefreshCw, Settings, ToggleLeft, Activity, Info, Database
} from "lucide-react";

interface DatabaseBackup {
  exportDate: string;
  appVersion: string;
  bookmarks: any[];
  emails: any[];
  folders: any[];
  tags: any[];
  prompts: any[];
  ssoEmailsList: any[];
  trashBookmarks: any[];
  trashEmails: any[];
}

export function AutomatedBackupPrompt() {
  const { language } = useLanguage();
  const isAr = language === "ar";

  const [isOpen, setIsOpen] = useState(false);
  const [stats, setStats] = useState({
    bookmarksCount: 0,
    emailsCount: 0,
    foldersCount: 0,
    tagsCount: 0,
    promptsCount: 0,
    ssoEmailsCount: 0,
  });

  const [lastBackupTime, setLastBackupTime] = useState<string | null>(null);

  // 1. Core trigger checker (Ticks every 15 seconds to remind or prompts instantly on mount if 24hr due)
  useEffect(() => {
    const checkBackupSchedule = () => {
      // Gather metadata list counts dynamically
      let bCount = 0, eCount = 0, fCount = 0, tCount = 0, pCount = 0, ssoCount = 0;
      try { bCount = JSON.parse(localStorage.getItem("sm_bookmarks") || "[]").length; } catch (e) {}
      try { eCount = JSON.parse(localStorage.getItem("sm_emails") || "[]").length; } catch (e) {}
      try { fCount = JSON.parse(localStorage.getItem("sm_folders") || "[]").length; } catch (e) {}
      try { tCount = JSON.parse(localStorage.getItem("sm_tags") || "[]").length; } catch (e) {}
      try { pCount = JSON.parse(localStorage.getItem("sm_ai_prompts") || "[]").length; } catch (e) {}
      try { ssoCount = JSON.parse(localStorage.getItem("sm_sso_emails_list") || "[]").length; } catch (e) {}

      setStats({
        bookmarksCount: bCount,
        emailsCount: eCount,
        foldersCount: fCount,
        tagsCount: tCount,
        promptsCount: pCount,
        ssoEmailsCount: ssoCount,
      });

      const lastPromptSaved = localStorage.getItem("sm_last_backup_prompt_timestamp");
      setLastBackupTime(lastPromptSaved ? new Date(parseInt(lastPromptSaved)).toLocaleString() : null);

      const currentTime = Date.now();
      const interval24Hours = 24 * 60 * 60 * 1000; // 86400000 ms

      if (!lastPromptSaved) {
        // Record initial timestamp, prompt on next cycle or set to now so it starts clean
        localStorage.setItem("sm_last_backup_prompt_timestamp", currentTime.toString());
      } else {
        const timeElapsed = currentTime - parseInt(lastPromptSaved);
        if (timeElapsed >= interval24Hours) {
          setIsOpen(true);
        }
      }
    };

    checkBackupSchedule();
    const interval = setInterval(checkBackupSchedule, 60000); // Check once per minute
    return () => clearInterval(interval);
  }, []);

  // 2. Download compiler trigger
  const triggerDownloadAction = () => {
    try {
      const bData = JSON.parse(localStorage.getItem("sm_bookmarks") || "[]");
      const eData = JSON.parse(localStorage.getItem("sm_emails") || "[]");
      const fData = JSON.parse(localStorage.getItem("sm_folders") || "[]");
      const tData = JSON.parse(localStorage.getItem("sm_tags") || "[]");
      const pData = JSON.parse(localStorage.getItem("sm_ai_prompts") || "[]");
      const ssoData = JSON.parse(localStorage.getItem("sm_sso_emails_list") || "[]");
      const tbData = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
      const teData = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");

      const compiledPayload: DatabaseBackup = {
        exportDate: new Date().toISOString(),
        appVersion: "16.5.5-AI-Unified",
        bookmarks: bData,
        emails: eData,
        folders: fData,
        tags: tData,
        prompts: pData,
        ssoEmailsList: ssoData,
        trashBookmarks: tbData,
        trashEmails: teData,
      };

      const jsonStr = JSON.stringify(compiledPayload, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
      const localUrl = URL.createObjectURL(blob);
      
      const virtualLink = document.createElement("a");
      virtualLink.href = localUrl;
      virtualLink.download = `smart_manager_database_full_backup_${new Date().toISOString().slice(0,10)}.json`;
      virtualLink.click();

      // Reset the 24 hour scheduler
      localStorage.setItem("sm_last_backup_prompt_timestamp", Date.now().toString());
      setIsOpen(false);
    } catch (e) {
      console.error("Backing up failed structurally: ", e);
    }
  };

  const handleSnoozeBackup = () => {
    // Snooze by advancing timestamp slightly so we don't annoy, or reset to prompt again in 4 hours
    const fourHoursMs = 4 * 60 * 60 * 1000;
    const futureSnoozeTime = Date.now() - (24 * 60 * 60 * 1000) + fourHoursMs; // triggers in 4 hours
    localStorage.setItem("sm_last_backup_prompt_timestamp", futureSnoozeTime.toString());
    setIsOpen(false);
  };

  const handleManualSkip = () => {
    // Reset full 24-hr period directly
    localStorage.setItem("sm_last_backup_prompt_timestamp", Date.now().toString());
    setIsOpen(false);
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in text-right"
      id="automated_backup_prompt_overlay"
    >
      <div 
        className="w-full max-w-lg bg-white dark:bg-gray-905 rounded-3xl border border-indigo-100 dark:border-indigo-950/40 shadow-2xl p-6 sm:p-7 space-y-6 animate-scale-in"
        id="backup_dialog_card"
      >
        {/* Banner with secure icon */}
        <div className="flex items-start gap-4">
          <div className="p-3.5 rounded-2xl bg-indigo-100 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 shrink-0">
            <Database className="h-6 w-6 animate-pulse" />
          </div>
          <div className="flex-1 space-y-1 min-w-0" style={{ direction: isAr ? "rtl" : "ltr" }}>
            <h3 className="font-sans font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
              {isAr ? "⏰ تنبيه النسخ الاحتياطي التلقائي (كل 24 ساعة)" : "⏰ Automated 24h Database Backup"}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-sans leading-relaxed">
              {isAr
                ? "لقد مرت 24 ساعة منذ آخر فحص لقواعد البيانات. لحماية حسابات الدخول الموحد، والمواقع، وجهات الاتصال، يوصي النظام بتنزيل نسخة احتياطية آمنة فوراً."
                : "It has been 24 hours since your last local backup check. To safeguard your loaded SSO profiles, folders, tags, prompts, and bookmarks, we recommend exporting a master backup."}
            </p>
          </div>
        </div>

        {/* Database Audit Statistics Panel */}
        <div 
          className="p-4 rounded-2xl bg-gray-50/50 dark:bg-gray-950/45 border border-gray-150 dark:border-gray-800 space-y-3"
          style={{ direction: isAr ? "rtl" : "ltr" }}
        >
          <h4 className="text-xs font-sans font-bold text-gray-600 dark:text-gray-400 flex items-center gap-1">
            <Activity className="h-3.5 w-3.5 text-indigo-500" />
            <span>{isAr ? "محتوى النسخة الاحتياطية الحالية:" : "Included Backup Artifacts:"}</span>
          </h4>

          <div className="grid grid-cols-2 gap-2 text-[11px] font-sans">
            <div className="flex items-center justify-between p-2 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-850">
              <span className="text-gray-400">{isAr ? "الروابط المحفوظة" : "Bookmarks"}:</span>
              <span className="font-bold text-gray-800 dark:text-white">{stats.bookmarksCount}</span>
            </div>
            <div className="flex items-center justify-between p-2 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-850">
              <span className="text-gray-400">{isAr ? "جهات الاتصال" : "Email Directory"}:</span>
              <span className="font-bold text-gray-800 dark:text-white">{stats.emailsCount}</span>
            </div>
            <div className="flex items-center justify-between p-2 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-850">
              <span className="text-gray-400">{isAr ? "المجلدات والأقسام" : "Folders"}:</span>
              <span className="font-bold text-gray-800 dark:text-white">{stats.foldersCount}</span>
            </div>
            <div className="flex items-center justify-between p-2 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-850">
              <span className="text-gray-400">{isAr ? "الكلمات المفتاحية" : "Tags"}:</span>
              <span className="font-bold text-gray-800 dark:text-white">{stats.tagsCount}</span>
            </div>
            <div className="flex items-center justify-between p-2 bg-white dark:bg-gray-900 rounded-lg border border-gray-100 dark:border-gray-850 col-span-2">
              <span className="text-gray-400">{isAr ? "بوابات الدخول السريع (SSO)" : "SSO Gateways Saved"}:</span>
              <span className="font-bold text-indigo-600 dark:text-indigo-400">{stats.ssoEmailsCount} {isAr ? "حساباً" : "Addresses"}</span>
            </div>
          </div>

          {lastBackupTime && (
            <div className="text-[10px] text-gray-400 dark:text-gray-505 font-mono pt-1 text-center border-t border-gray-100 dark:border-gray-800">
              {isAr ? "آخر فحص نسخ احتياطي تم في:" : "Last backup trigger point verified at:"} {lastBackupTime}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={handleManualSkip}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-sans font-bold text-gray-500 hover:text-gray-700 dark:text-gray-300 dark:hover:text-white transition rounded-xl cursor-pointer"
          >
            {isAr ? "تخطي لـ 24 ساعة القادمة" : "Don't show for 24 hours"}
          </button>
          
          <button
            type="button"
            onClick={handleSnoozeBackup}
            className="w-full sm:w-auto px-4 py-2.5 text-xs font-sans font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/30 hover:bg-indigo-100 dark:hover:bg-indigo-950/60 rounded-xl transition cursor-pointer"
          >
            {isAr ? "غفوة (تذكيري بعد 4 ساعات)" : "Snooze (Remind in 4 hours)"}
          </button>

          <button
            type="button"
            onClick={triggerDownloadAction}
            className="w-full sm:w-auto px-5 py-2.5 text-xs font-sans font-extrabold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/10 cursor-pointer"
          >
            <Download className="h-4.5 w-4.5" />
            <span>{isAr ? "تنزيل ملف النسخة الاحتياطية (JSON) ⚡" : "Download Master Backup (JSON) ⚡"}</span>
          </button>
        </div>

      </div>
    </div>
  );
}
