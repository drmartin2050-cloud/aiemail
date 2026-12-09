/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import {
  verifyPasswordHash,
  setCustomPassword,
  resetDefaultPassword,
  setPasswordDisabled,
  isPasswordProtectionDisabled,
  lockWorkspaceSession
} from "../components/common/PasswordGate";
import {
  Download,
  Upload,
  AlertTriangle,
  FileJson,
  CheckCircle2,
  FileText,
  Lock,
  ShieldCheck,
  RotateCcw
} from "lucide-react";

interface SettingsProps {
  bookmarks?: any[];
  emails?: any[];
  folders?: any[];
  tags?: any[];
  prompts?: any[];
  tokens?: any[];
  onImportBookmarksHTML: (htmlText: string) => Promise<number>;
  onImportJSON: (jsonText: string) => Promise<boolean>;
  onRefresh: () => Promise<void>;
  onLockApp?: () => void;
}

export function Settings({
  bookmarks,
  emails,
  folders,
  tags,
  prompts,
  tokens,
  onImportBookmarksHTML,
  onImportJSON,
  onRefresh,
  onLockApp
}: SettingsProps) {
  const { t, language } = useLanguage();
  const isAr = language === "ar";
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  // Password management state
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmNewPwd, setConfirmNewPwd] = useState("");
  const [pwdDisabled, setPwdDisabled] = useState<boolean>(() => isPasswordProtectionDisabled());
  const [savingPwd, setSavingPwd] = useState(false);

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg("");
    setErrorMsg("");

    if (!currentPwd || !newPwd) {
      setErrorMsg(isAr ? "يرجى إدخال كلمة المرور الحالية والجديدة." : "Enter current and new passwords.");
      return;
    }
    if (newPwd.length < 4) {
      setErrorMsg(isAr ? "كلمة المرور الجديدة يجب أن تكون 4 أحرف على الأقل." : "New password must be at least 4 characters.");
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setErrorMsg(isAr ? "كلمة المرور الجديدة وتأكيدها غير متطابقين." : "New password confirmation does not match.");
      return;
    }

    setSavingPwd(true);
    try {
      const valid = await verifyPasswordHash(currentPwd);
      if (!valid) {
        setErrorMsg(isAr ? "كلمة المرور الحالية غير صحيحة." : "Current password is incorrect.");
        return;
      }
      await setCustomPassword(newPwd);
      setCurrentPwd("");
      setNewPwd("");
      setConfirmNewPwd("");
      setSuccessMsg(isAr ? "تم تحديث كلمة المرور بنجاح وحفظها بأمان (SHA-256)." : "Password updated securely.");
    } finally {
      setSavingPwd(false);
    }
  };

  const handleResetDefaultPwd = async () => {
    setSuccessMsg("");
    setErrorMsg("");
    if (!currentPwd) {
      setErrorMsg(isAr ? "أدخل كلمة المرور الحالية أولاً لاستعادة الافتراضية." : "Enter current password first.");
      return;
    }
    const valid = await verifyPasswordHash(currentPwd);
    if (!valid) {
      setErrorMsg(isAr ? "كلمة المرور الحالية غير صحيحة." : "Current password is incorrect.");
      return;
    }
    resetDefaultPassword();
    setCurrentPwd("");
    setSuccessMsg(isAr ? "تمت استعادة كلمة المرور الافتراضية للحماية." : "Restored default protection password.");
  };

  const handleToggleGateEnabled = (disableGate: boolean) => {
    setPasswordDisabled(disableGate);
    setPwdDisabled(disableGate);
    setSuccessMsg(
      disableGate
        ? isAr
          ? "تم تعطيل قفل الدخول مؤقتاً."
          : "Login password gate temporarily disabled."
        : isAr
        ? "تم تفعيل بوابة الحماية بكلمة المرور."
        : "Login password protection enabled."
    );
  };

  // Export JSON
  const handleExportJSON = () => {
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const readLocal = (k: string) => {
        try {
          return JSON.parse(localStorage.getItem(k) || "[]");
        } catch {
          return [];
        }
      };

      const payload = {
        version: "16.5.5",
        exportedAt: new Date().toISOString(),
        bookmarks: bookmarks ?? readLocal("sm_bookmarks"),
        emails: emails ?? readLocal("sm_emails"),
        folders: folders ?? readLocal("sm_folders"),
        tags: tags ?? readLocal("sm_tags"),
        prompts: prompts ?? readLocal("sm_ai_prompts"),
        tokens: tokens ?? readLocal("sm_api_tokens")
      };

      const stringifiedBlob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const dlLink = document.createElement("a");
      dlLink.href = URL.createObjectURL(stringifiedBlob);
      dlLink.download = `smart_manager_backup_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(dlLink);
      dlLink.click();
      document.body.removeChild(dlLink);
      URL.revokeObjectURL(dlLink.href);

      setSuccessMsg(
        isAr
          ? "تم تصدير نسخة العمل الشاملة بنجاح كملف JSON!"
          : "Exported complete workspace package to JSON successfully!"
      );
    } catch (err: any) {
      setErrorMsg("Failed to package dataset: " + err.message);
    }
  };

  const handleJsonUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSuccessMsg("");
    setErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) return;

    const fileReader = new FileReader();
    fileReader.onload = async (event) => {
      try {
        const textValue = event.target?.result as string;
        const valid = await onImportJSON(textValue);
        if (valid) {
          setSuccessMsg(
            isAr
              ? "تم استعادة كافة البيانات والروابط والوسوم بنجاح!"
              : "Restored backup parameters successfully!"
          );
          await onRefresh();
        } else {
          setErrorMsg(
            isAr
              ? "الملف غير صالح أو لا يحتوي على بنية الإعداد المطلوبة"
              : "Invalid JSON schema configuration format."
          );
        }
      } catch (err: any) {
        setErrorMsg("Parsing failed: " + err.message);
      }
    };
    fileReader.readAsText(file);
  };

  const handleHtmlUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSuccessMsg("");
    setErrorMsg("");
    const file = e.target.files?.[0];
    if (!file) return;

    const fileReader = new FileReader();
    fileReader.onload = async (event) => {
      try {
        const textValue = event.target?.result as string;
        const processed = await onImportBookmarksHTML(textValue);
        setSuccessMsg(
          isAr
            ? `تم استيراد ومعالجة عدد ${processed} روابط بنجاح!`
            : `Processed and imported ${processed} browser bookmarks successfully!`
        );
        await onRefresh();
      } catch (err: any) {
        setErrorMsg("Failed to ingest browser export " + err.message);
      }
    };
    fileReader.readAsText(file);
  };

  const handleConfirmWipeDatabase = () => {
    localStorage.clear();
    window.location.reload();
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const fileReader = new FileReader();
    fileReader.onload = async (evt) => {
      try {
        const text = evt.target?.result as string;
        if (file.name.endsWith(".json")) {
          const ok = await onImportJSON(text);
          if (ok) {
            setSuccessMsg(
              isAr ? "اكتمل استيراد وتخصيص كائنات JSON بنجاح." : "JSON model tables built successfully."
            );
            await onRefresh();
          }
        } else if (file.name.endsWith(".html") || file.name.endsWith(".htm")) {
          const count = await onImportBookmarksHTML(text);
          setSuccessMsg(
            isAr ? `تم استخراج ${count} روابط بالذكاء الاصطناعي!` : `Harvested ${count} active website URL handles.`
          );
          await onRefresh();
        } else {
          setErrorMsg("Unsupported file format. Please drop HTML bookmarks export or JSON backup file.");
        }
      } catch (err: any) {
        setErrorMsg("Ingestion crashed: " + err.message);
      }
    };
    fileReader.readAsText(file);
  };

  return (
    <div className="space-y-6" id="settings_view_container">
      {/* Header */}
      <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-gray-800" id="settings_head_block">
        <FileJson className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
        <h2 className="font-sans font-bold text-lg text-gray-900 dark:text-white">{t("settings")}</h2>
      </div>

      {/* Messages */}
      {successMsg && (
        <div
          className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40 p-4 rounded-xl flex items-center gap-3 text-emerald-800 dark:text-emerald-400 text-xs font-semibold"
          id="settings_success_panel"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div
          className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 p-4 rounded-xl flex items-center gap-3 text-rose-800 dark:text-rose-400 text-xs font-semibold"
          id="settings_error_panel"
        >
          <AlertTriangle className="h-5 w-5 text-rose-500 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Password Security Management Card */}
      <div
        id="settings_password_security_card"
        className="bg-white dark:bg-gray-900 border border-indigo-200/70 dark:border-indigo-900/50 rounded-2xl p-5 shadow-sm space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-600 text-white">
              <Lock className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-sans font-bold text-sm text-gray-900 dark:text-white">
                {isAr ? "الحماية بكلمة المرور وقفل البرنامج" : "Password Protection & Workspace Lock"}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {isAr
                  ? "تُتحقق كلمة المرور بتشفير SHA-256 محلياً لحماية الدخول إلى البرنامج."
                  : "Verified locally via SHA-256 digest before entering workspace."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleToggleGateEnabled(!pwdDisabled)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                pwdDisabled
                  ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300 text-amber-700 dark:text-amber-300"
                  : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {pwdDisabled
                ? isAr
                  ? "الحماية معطّلة (اضغط للتفعيل)"
                  : "Gate Disabled (Enable)"
                : isAr
                ? "الحماية مفعّلة ✓"
                : "Gate Active ✓"}
            </button>

            {onLockApp && !pwdDisabled && (
              <button
                type="button"
                onClick={() => {
                  lockWorkspaceSession();
                  onLockApp();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{isAr ? "قفل البرنامج الآن" : "Lock Now"}</span>
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleUpdatePassword} className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
          <input
            type="password"
            dir="ltr"
            value={currentPwd}
            onChange={(e) => setCurrentPwd(e.target.value)}
            placeholder={isAr ? "كلمة المرور الحالية" : "Current password"}
            className="px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 text-xs font-mono text-gray-900 dark:text-white"
          />
          <input
            type="password"
            dir="ltr"
            value={newPwd}
            onChange={(e) => setNewPwd(e.target.value)}
            placeholder={isAr ? "كلمة المرور الجديدة" : "New password"}
            className="px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 text-xs font-mono text-gray-900 dark:text-white"
          />
          <input
            type="password"
            dir="ltr"
            value={confirmNewPwd}
            onChange={(e) => setConfirmNewPwd(e.target.value)}
            placeholder={isAr ? "تأكيد كلمة المرور الجديدة" : "Confirm new password"}
            className="px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 text-xs font-mono text-gray-900 dark:text-white"
          />
          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={savingPwd}
              className="flex-1 py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{isAr ? "تغيير" : "Update"}</span>
            </button>
            <button
              type="button"
              onClick={handleResetDefaultPwd}
              className="py-2.5 px-3 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
              title={isAr ? "استعادة كلمة المرور الافتراضية" : "Reset to default password"}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </div>

      {/* Settings Sections blocks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="settings_options_grid">
        {/* Export JSON Block */}
        <div
          id="deck_export_card"
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4"
        >
          <h3 className="font-sans font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
            <Download className="h-4 w-4 text-indigo-500" />
            {isAr ? "تصدير حزمة نسخة احتياطية" : "Export Comprehensive Workspace Package"}
          </h3>
          <p className="text-gray-500 dark:text-gray-400 text-xs leading-relaxed font-sans">
            {isAr
              ? "قم بتنزيل كافة الروابط وقوائم البريد الإلكتروني والوسوم المخصصة والمجلدات في ملف JSON واحد للاستخدام لاحقاً."
              : "Generate a complete local JSON structured dump containing all elements, contacts, customized priority trees, and tags."}
          </p>
          <button
            id="btn_export_database_action"
            type="button"
            onClick={handleExportJSON}
            className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold transition active:scale-95 cursor-pointer flex items-center justify-center gap-2"
          >
            <Download className="h-4 w-4" />
            <span>{t("exportBackup")}</span>
          </button>
        </div>

        {/* Restore Backup Area */}
        <div
          id="deck_restore_card"
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4"
        >
          <h3 className="font-sans font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
            <Upload className="h-4 w-4 text-indigo-500" />
            {isAr ? "استعادة من ملف احتياطي" : "Restore Backup Parameter Profile"}
          </h3>
          <p className="text-gray-500 dark:text-gray-400 text-xs leading-relaxed font-sans">
            {isAr
              ? "اختر ملف JSON الذي قمت بتصديره مسبقاً لاستعادة المعطيات في المتصفح."
              : "Upload a validated JSON parameters backup file to restore workspace tables immediately."}
          </p>
          <div className="relative" id="file_import_picker_wrapper">
            <input
              id="input_json_file_selector"
              type="file"
              accept=".json"
              onChange={handleJsonUpload}
              className="absolute inset-0 opacity-0 w-full cursor-pointer h-10"
            />
            <button
              id="btn_restore_uploader"
              type="button"
              className="w-full py-2.5 px-4 bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Upload className="h-4 w-4" />
              <span>{t("importBackup")}</span>
            </button>
          </div>
        </div>

        {/* Drag & Drop Upload Zone */}
        <div
          id="drag_drop_ingestion_deck"
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          className={`col-span-1 md:col-span-2 border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center transition ${
            dragActive
              ? "border-indigo-500 bg-indigo-50/10 dark:bg-indigo-950/20"
              : "border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"
          }`}
        >
          <div className="p-4 bg-indigo-50 dark:bg-indigo-950/40 rounded-full text-indigo-600 dark:text-indigo-400 mb-3 shrink-0">
            <FileText className="h-8 w-8" />
          </div>
          <h4 className="font-bold text-sm font-sans text-gray-900 dark:text-white">
            {isAr ? "اسحب وأفلت الملفات لشرارة التحليل والدمج" : "Drag & Drop Files for Smart Ingestion"}
          </h4>
          <p className="text-gray-400 text-xs font-sans mt-2 max-w-sm leading-relaxed">
            {isAr
              ? "اسحب ملف النسخة الاحتياطية JSON أو ملف الروابط المصدرة من المتصفح HTML هنا للاستيراد التلقائي فوراً!"
              : "Support drag & drop for JSON tables backup or browser export .html catalogs."}
          </p>

          <div className="flex gap-4 mt-5" id="drag_drop_manual_buttons">
            <div className="relative">
              <input
                id="input_html_manual_upload"
                type="file"
                accept=".html,.htm"
                onChange={handleHtmlUpload}
                className="absolute inset-0 opacity-0 w-full cursor-pointer h-8"
              />
              <button
                id="btn_upload_html_trigger"
                type="button"
                className="px-4 py-2 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-400 transition"
              >
                {isAr ? "استيراد ملف HTML للمتصفح" : "Import Browser HTML"}
              </button>
            </div>
          </div>
        </div>

        {/* Wipe storage warning console */}
        <div
          id="deck_danger_zone"
          className="col-span-1 md:col-span-2 bg-rose-50/20 dark:bg-rose-950/10 border border-rose-200/60 dark:border-rose-950 rounded-2xl p-5 space-y-4"
        >
          <h3 className="font-sans font-bold text-sm text-rose-700 dark:text-rose-400 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            {isAr ? "منطقة أمن التصفير" : "Dangerous Zone: Structural Purging"}
          </h3>
          <p className="text-gray-600 dark:text-gray-400 text-xs leading-relaxed font-sans">
            {isAr
              ? "سيؤدي هذا الإجراء إلى مسح كافة الروابط والوسوم والمجلدات وجهات الاتصال المحفوظة من ذاكرة التخزين المحلية نهائياً."
              : "Completely wipes client-side storage databases. This action cannot be undone."}
          </p>
          {confirmWipe ? (
            <div className="flex flex-wrap items-center gap-3">
              <button
                id="btn_confirm_wipe_database"
                type="button"
                onClick={handleConfirmWipeDatabase}
                className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                {isAr ? "تأكيد المسح النهائي" : "Confirm Final Purge"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmWipe(false)}
                className="px-4 py-2.5 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-semibold transition cursor-pointer"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
            </div>
          ) : (
            <button
              id="btn_wipe_all_database_tables"
              type="button"
              onClick={() => setConfirmWipe(true)}
              className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer"
            >
              {isAr ? "تهيئة وتصفير قاعدة التخزين بالكامل" : "Purge Storage Cluster"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
