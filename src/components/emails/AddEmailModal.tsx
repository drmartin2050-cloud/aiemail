/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { EmailContact, CategoryType, PriorityType, Folder } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { AIService } from "../../services/api";
import { Save, X, Loader2, Sparkles, CheckCircle2, AlertTriangle } from "lucide-react";

interface AddEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (e: Omit<EmailContact, "id" | "createdAt" | "updatedAt" | "userId"> & { id?: string; domain?: string; verified?: boolean; isDisposable?: boolean; communicationCount?: number }) => Promise<any>;
  editingContact?: EmailContact;
  folders?: Folder[];
}

export function AddEmailModal({ isOpen, onClose, onSave, editingContact, folders }: AddEmailModalProps) {
  const { t, language } = useLanguage();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [category, setCategory] = useState<CategoryType>(CategoryType.WORK);
  const [priority, setPriority] = useState<PriorityType>(PriorityType.MEDIUM);
  const [tagsInput, setTagsInput] = useState("");
  const [notes, setNotes] = useState("");
  const [favorite, setFavorite] = useState(false);
  const [folderId, setFolderId] = useState("");

  const [checkingEmail, setCheckingEmail] = useState(false);
  const [validationResult, setValidationResult] = useState<{ checked: boolean; valid: boolean; hasMx?: boolean; isDisposable: boolean; domain: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (editingContact) {
      setEmail(editingContact.email);
      setName(editingContact.name || "");
      setCompany(editingContact.company || "");
      setCategory(editingContact.category);
      setPriority(editingContact.priority);
      setTagsInput(editingContact.tags.join(", "));
      setNotes(editingContact.notes || "");
      setFavorite(editingContact.favorite);
      setFolderId(editingContact.folderId || "");
      setValidationResult({
        checked: true,
        valid: editingContact.verified,
        isDisposable: editingContact.isDisposable,
        domain: editingContact.domain
      });
    } else {
      setEmail("");
      setName("");
      setCompany("");
      setCategory(CategoryType.WORK);
      setPriority(PriorityType.MEDIUM);
      setTagsInput("");
      setNotes("");
      setFavorite(false);
      setFolderId("");
      setValidationResult(null);
    }
    setErrorMsg("");
  }, [editingContact, isOpen]);

  if (!isOpen) return null;

  // On demand real DNS/MX verification trigger
  const handleVerifyEmail = async () => {
    if (!email.trim() || !email.includes("@")) {
      setErrorMsg(language === "ar" ? "يرجى كتابة عنوان بريد إلكتروني صحيح للتحقق منه" : "Please input a valid email to verify");
      return;
    }

    setCheckingEmail(true);
    setErrorMsg("");
    try {
      const results = await AIService.verifyEmail(email);
      setValidationResult({
        checked: true,
        valid: results.valid,
        hasMx: results.hasMx,
        isDisposable: results.isDisposable,
        domain: results.domain
      });
      if (results.company && !company) {
        setCompany(results.company);
      }
      if (results.nameHeuristic && !name) {
        setName(results.nameHeuristic);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || t("aiError"));
    } finally {
      setCheckingEmail(false);
    }
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setErrorMsg("");

    if (!email.trim()) {
      setErrorMsg(language === "ar" ? "عنوان البريد مطلوب" : "Email is required");
      return;
    }

    setSubmitting(true);
    try {
      let finalVerified = false;
      let finalDisposable = false;
      let finalDomain = email.trim().split("@")[1]?.toLowerCase() || "";
      let finalCompany = company;

      if (!validationResult || !validationResult.checked || email.trim().toLowerCase() !== (editingContact?.email || "").toLowerCase().trim()) {
        try {
          const results = await AIService.verifyEmail(email.trim());
          finalVerified = results.valid;
          finalDisposable = results.isDisposable;
          finalDomain = results.domain;
          if (results.company && !company) {
            finalCompany = results.company;
          }
        } catch {
          const splits = email.trim().split("@");
          finalDomain = splits[1]?.toLowerCase() || "";
          finalDisposable = false;
          finalVerified = false;
        }
      } else {
        finalVerified = validationResult.valid;
        finalDisposable = validationResult.isDisposable;
        finalDomain = validationResult.domain;
      }

      const parsedTags = tagsInput
        .split(",")
        .map(ts => ts.trim().toLowerCase())
        .filter(ts => ts.length > 0);

      await onSave({
        id: editingContact?.id,
        email: email.trim(),
        name: name.trim() || undefined,
        company: finalCompany.trim() || undefined,
        category,
        priority,
        tags: parsedTags,
        notes: notes.trim() || undefined,
        favorite,
        folderId: folderId || undefined,
        domain: finalDomain,
        verified: finalVerified,
        isDisposable: finalDisposable,
        communicationCount: editingContact?.communicationCount || 0
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save email address contact");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" id="add_email_modal_backdrop">
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-lg rounded-2xl shadow-3xl overflow-hidden flex flex-col max-h-[90vh]" id="add_email_modal">
        {/* Header */}
        <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between" id="email_modal_header">
          <h3 className="text-lg font-bold text-gray-950 dark:text-white font-sans" id="email_modal_title">
            {editingContact ? t("editEmail") : t("addEmail")}
          </h3>
          <button
            id="btn_email_modal_close"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-250"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 font-sans" id="email_modal_form">
          {errorMsg && (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-900/40 p-3 rounded-lg text-rose-700 dark:text-rose-400 text-xs font-medium" id="email_modal_error_banner">
              {errorMsg}
            </div>
          )}

          {/* Email input field */}
          <div className="space-y-1.5" id="form_group_email_addr">
            <label htmlFor="input_email_address" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("emails").split(" ")[0]} *
            </label>
            <div className="flex gap-2" id="email_input_row">
              <input
                id="input_email_address"
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="sundar@google.com"
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right font-mono"
              />
              <button
                id="btn_email_verify"
                type="button"
                onClick={handleVerifyEmail}
                disabled={checkingEmail}
                className="px-3.5 py-2.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 hover:bg-indigo-100 rounded-xl text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-60 cursor-pointer"
              >
                {checkingEmail ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-indigo-500" />}
                <span>تحقق دقيق</span>
              </button>
            </div>
          </div>

          {/* Verification Results Panel */}
          {validationResult && validationResult.checked && (
            <div className={`p-3.5 rounded-xl border flex items-center justify-between text-xs font-medium ${validationResult.valid && !validationResult.isDisposable ? "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-400" : "bg-rose-50 dark:bg-rose-950/20 border-rose-100 dark:border-rose-900/40 text-rose-700 dark:text-rose-400"}`} id="email_verify_feedback">
              <div className="flex items-center gap-2">
                {validationResult.valid && !validationResult.isDisposable ? (
                  <>
                    <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
                    <span>
                      {language === "ar"
                        ? `عنوان صالح ومؤكد عبر DNS MX: `
                        : `Verified via DNS MX: `}
                      <span className="font-mono text-[10px]">{validationResult.domain}</span>
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4.5 w-4.5 text-rose-500 shrink-0" />
                    <span>
                      {validationResult.isDisposable
                        ? (language === "ar" ? "نطاق بريد مؤقت (Disposable)!" : "Disposable temporary domain detected!")
                        : validationResult.hasMx === false
                        ? (language === "ar" ? "النطاق لا يمتلك سجلات MX لاستقبال البريد." : "Domain has no valid DNS MX records.")
                        : (language === "ar" ? "بريد غير صالح أو لم يتم التحقق منه." : "Invalid or unverified email address.")}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Contact Name */}
          <div className="space-y-1.5" id="form_group_contact_name">
            <label htmlFor="input_email_contact_name" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("name")}
            </label>
            <input
              id="input_email_contact_name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Sundar Pichai"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right"
            />
          </div>

          {/* Company */}
          <div className="space-y-1.5" id="form_group_contact_company">
            <label htmlFor="input_email_contact_company" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("company")}
            </label>
            <input
              id="input_email_contact_company"
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Google LLC"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right"
            />
          </div>

          <div className="grid grid-cols-2 gap-4" id="form_group_double_column">
            {/* Category selection */}
            <div className="space-y-1.5">
              <label htmlFor="select_email_category" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
                {t("category")}
              </label>
              <select
                id="select_email_category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryType)}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right cursor-pointer"
              >
                {Object.values(CategoryType).map((cat) => (
                  <option key={cat} value={cat}>{t(`categories.${cat}`)}</option>
                ))}
              </select>
            </div>

            {/* Priority selection */}
            <div className="space-y-1.5">
              <label htmlFor="select_email_priority" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
                {t("priority")}
              </label>
              <select
                id="select_email_priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityType)}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right cursor-pointer"
              >
                {Object.values(PriorityType).map((prio) => {
                  const prioStr = prio as string;
                  return (
                    <option key={prioStr} value={prioStr}>
                      {t(`priority${prioStr.charAt(0).toUpperCase() + prioStr.slice(1)}`)}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Folder selection (Full columns row span) */}
            <div className="space-y-1.5 col-span-2" id="form_group_email_folder">
              <label htmlFor="select_email_folder" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
                {language === "ar" ? "الملف / المجلد" : "Folder"}
              </label>
              <select
                id="select_email_folder"
                value={folderId}
                onChange={(e) => setFolderId(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right cursor-pointer"
              >
                <option value="">{t("noFolder")}</option>
                {folders
                  ?.filter((f) => f.type === "email" || f.type === "all")
                  .map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
              </select>
            </div>
          </div>

          {/* Tags */}
          <div className="space-y-1.5" id="form_group_email_tags">
            <label htmlFor="input_email_tags" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("tags")} (مفصولة بفاصلة)
            </label>
            <input
              id="input_email_tags"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="work, vip, leads"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right"
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5" id="form_group_email_notes">
            <label htmlFor="input_email_notes" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("notes")}
            </label>
            <textarea
              id="input_email_notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="اكتب ملاحظات هامة عن اتصالك..."
              rows={3}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right"
            />
          </div>

          {/* Favorite toggle */}
          <div className="flex items-center justify-between p-3.5 bg-gray-50 dark:bg-gray-850/20 rounded-xl border border-gray-100 dark:border-gray-800" id="form_group_email_favorite">
            <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">{t("favorite")}</span>
            <input
              id="checkbox_email_favorite"
              type="checkbox"
              checked={favorite}
              onChange={(e) => setFavorite(e.target.checked)}
              className="h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500 border-gray-300 dark:border-gray-700"
            />
          </div>

          {/* Actions panel */}
          <div className="p-4 border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 flex justify-end gap-3 -mx-6 -mb-6" id="email_modal_actions">
            <button
              id="btn_email_modal_cancel"
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 text-xs font-semibold rounded-xl hover:bg-gray-50"
            >
              {t("cancel")}
            </button>
            <button
              id="btn_email_modal_submit"
              type="submit"
              disabled={submitting || checkingEmail}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl shadow-md cursor-pointer flex items-center gap-1.5 transition disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>{t("save")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
