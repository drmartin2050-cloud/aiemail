/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Bookmark } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { AIService } from "../../services/api";
import { X, Loader2, Sparkles, Check, AlertTriangle, Globe, HelpCircle, ExternalLink, Trash2 } from "lucide-react";

interface SmartFixModalProps {
  isOpen: boolean;
  bookmark: Bookmark | null;
  onClose: () => void;
  onApplyFix: (id: string, fixedUrl: string) => Promise<void>;
  onDelete?: (id: string, permanent?: boolean) => Promise<void> | void;
}

export function SmartFixModal({ isOpen, bookmark, onClose, onApplyFix, onDelete }: SmartFixModalProps) {
  const { language } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [diagnosis, setDiagnosis] = useState("");
  const [suggestions, setSuggestions] = useState<{ url: string; label: string }[]>([]);
  const [customUrl, setCustomUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [appliedIndex, setAppliedIndex] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (isOpen && bookmark) {
      setLoading(true);
      setDiagnosis("");
      setSuggestions([]);
      setCustomUrl(bookmark.url);
      setAppliedIndex(null);
      setConfirmDelete(false);

      AIService.fixBrokenUrl(bookmark.url, bookmark.title, language)
        .then((res) => {
          setDiagnosis(res.diagnosis);
          setSuggestions(res.suggestions || []);
          if (res.suggestions && res.suggestions.length > 0) {
            setCustomUrl(res.suggestions[0].url);
          }
        })
        .catch((err) => {
          console.error("Failed to load AI suggestions:", err);
        })
        .finally(() => {
          setLoading(false);
        });
    }
  }, [isOpen, bookmark, language]);

  if (!isOpen || !bookmark) return null;

  const handleApply = async (urlToApply: string, idx: number | null) => {
    setSubmitting(true);
    try {
      if (idx !== null) {
        setAppliedIndex(idx);
      }
      await onApplyFix(bookmark.id, urlToApply);
      onClose();
    } catch (err) {
      console.error("Failed to apply AI link repair:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBroken = async (permanent: boolean) => {
    if (!onDelete) return;
    setSubmitting(true);
    try {
      await onDelete(bookmark.id, permanent);
      onClose();
    } catch (err) {
      console.error("Failed to delete broken bookmark:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const isAr = language === "ar";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/60 backdrop-blur-sm animate-fade-in"
      id="modal_smart_fix_backdrop"
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-gray-900 border border-gray-150 dark:border-gray-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        id="modal_smart_fix_box"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 dark:border-gray-805 flex items-center justify-between bg-gray-50/50 dark:bg-gray-850/20">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white font-sans">
                {isAr ? "التصليح الذكي للرابط المعطل" : "Smart AI Link Repair"}
              </h3>
              <p className="text-[11px] text-gray-500 font-sans mt-0.5">
                {isAr ? "تحليل الذكاء الاصطناعي لاكتشاف الأخطاء وتصحيحها" : "AI diagnostics and alternative URL resolution"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 px-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 dark:text-gray-500 hover:text-gray-650 dark:hover:text-gray-300 transition duration-150 font-sans cursor-pointer flex items-center justify-center"
            id="btn_smart_fix_close_header"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Main Broken Info */}
          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-850/30 border border-gray-150/50 dark:border-gray-800/65">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest block mb-1">
              {isAr ? "الرابط التالف حالياً" : "Current Broken URL"}
            </span>
            <div className="flex gap-2 items-center min-w-0">
              <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
              <span className="text-xs font-mono text-gray-700 dark:text-gray-300 truncate" title={bookmark.url}>
                {bookmark.url}
              </span>
            </div>
            {bookmark.title && (
              <p className="text-xs font-sans text-gray-500 dark:text-gray-400 mt-1 pl-6">
                <strong>{isAr ? "عنوان الموقع:" : "Title:"}</strong> {bookmark.title}
              </p>
            )}
          </div>

          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-4">
              <Loader2 className="h-8 w-8 text-indigo-500 animate-spin" />
              <div className="text-center space-y-1">
                <p className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                  {isAr ? "جاري تشغيل تحليل الذكاء الاصطناعي..." : "Running intelligent AI diagnosis..."}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {isAr ? "مراجعة بنية النطاق، بروتوكولات الاتصال، واكتشاف الأخطاء الإملائية" : "Checking domain structures, secure protocols, and known spelling errors"}
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Diagnosis section */}
              {diagnosis && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest block flex items-center gap-1.5">
                    <HelpCircle className="h-3.5 w-3.5 text-indigo-500" />
                    {isAr ? "تشخيص المشكلة بالذكاء الاصطناعي" : "AI Issue Diagnosis"}
                  </label>
                  <div className="p-4.5 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/10 border border-indigo-100/40 dark:border-indigo-950/45 text-xs text-gray-750 dark:text-gray-250 leading-relaxed font-sans">
                    {diagnosis}
                  </div>
                </div>
              )}

              {/* Suggestions Options */}
              <div className="space-y-2.5">
                <label className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest block">
                  {isAr ? "خيارات التصحيح المقترحة" : "Suggested Correction Options"}
                </label>

                {suggestions.length === 0 ? (
                  <p className="text-xs text-gray-400 italic">
                    {isAr ? "لا توجد اقتراحات آلية جاهزة." : "No automated suggestions ready."}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {suggestions.map((suggestion, index) => (
                      <div
                        key={index}
                        className="p-3.5 rounded-2xl border border-gray-150 dark:border-gray-800 bg-white dark:bg-gray-900/60 hover:bg-gray-50 dark:hover:bg-gray-850/10 transition flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950/50 text-indigo-650 dark:text-indigo-400 font-sans font-bold px-2 py-0.5 rounded-md mb-1.5 inline-block">
                            {suggestion.label}
                          </span>
                          <span className="text-xs font-mono text-gray-650 dark:text-gray-350 block truncate" title={suggestion.url}>
                            {suggestion.url}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={suggestion.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 px-2 text-[10px] text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition flex items-center gap-1 font-sans"
                            title={isAr ? "معاينة الفتح" : "Preview open"}
                          >
                            <span>{isAr ? "تفقد" : "Test"}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleApply(suggestion.url, index)}
                            disabled={submitting}
                            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-sans font-semibold transition cursor-pointer disabled:opacity-50 flex items-center gap-1"
                          >
                            {submitting && appliedIndex === index ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" />
                            )}
                            <span>{isAr ? "تطبيق" : "Apply"}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Custom manual fix path block */}
              <div className="pt-2 border-t border-gray-100 dark:border-gray-805 space-y-2">
                <label htmlFor="custom_smart_url_fix" className="text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest block">
                  {isAr ? "أو تعديل الرابط يدوياً وتطبيقه" : "Or modify & apply custom URL"}
                </label>
                <div className="flex gap-2">
                  <input
                    id="custom_smart_url_fix"
                    type="text"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-xs font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                    placeholder="https://example.com"
                  />
                  <button
                    type="button"
                    onClick={() => handleApply(customUrl, null)}
                    disabled={submitting || !customUrl.trim() || customUrl === bookmark.url}
                    className="px-4 py-2.5 rounded-xl bg-gray-950 dark:bg-white text-white dark:text-gray-900 text-xs font-sans font-semibold hover:bg-gray-850 dark:hover:bg-gray-100 transition duration-150 cursor-pointer disabled:opacity-40 shrink-0"
                  >
                    {submitting && appliedIndex === null ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      isAr ? "حفظ وتصحيح" : "Save Fix"
                    )}
                  </button>
                </div>
              </div>

              {/* Delete unrecoverable broken link */}
              {onDelete && (
                <div className="pt-3 border-t border-rose-100 dark:border-rose-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-rose-50/60 dark:bg-rose-950/15 p-3.5 rounded-2xl">
                  <div className="text-xs font-sans text-rose-800 dark:text-rose-300">
                    <span className="font-bold block">
                      {isAr ? "الرابط غير صالح أو لم يعد موجوداً؟" : "Link permanently dead?"}
                    </span>
                    <span className="text-[11px] opacity-80">
                      {isAr ? "يمكنك نقله لسلة المهملات أو مسحه نهائياً من قاعدة البيانات." : "Move it to trash or permanently delete it."}
                    </span>
                  </div>
                  {!confirmDelete ? (
                    <button
                      id="btn_smart_fix_delete_broken"
                      type="button"
                      disabled={submitting}
                      onClick={() => setConfirmDelete(true)}
                      className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-sans font-bold flex items-center gap-1.5 cursor-pointer transition shrink-0 self-start sm:self-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{isAr ? "حذف الرابط التالف" : "Delete Broken Link"}</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleDeleteBroken(false)}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer transition"
                      >
                        {isAr ? "نقل للمهملات" : "Move to Trash"}
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleDeleteBroken(true)}
                        className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer transition"
                      >
                        {isAr ? "حذف نهائي" : "Delete Forever"}
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setConfirmDelete(false)}
                        className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 text-[11px] font-semibold cursor-pointer"
                      >
                        {isAr ? "إلغاء" : "Cancel"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
