/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Bookmark, CategoryType, Folder } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { AIService } from "../../services/api";
import { Sparkles, Loader2, Save, X } from "lucide-react";
import { BookmarkCard } from "./BookmarkCard";

interface AddBookmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (b: Omit<Bookmark, "id" | "createdAt" | "updatedAt" | "userId"> & { id?: string }) => Promise<any>;
  editingBookmark?: Bookmark;
  folders?: Folder[];
}

export function AddBookmarkModal({ isOpen, onClose, onSave, editingBookmark, folders }: AddBookmarkModalProps) {
  const { t, language } = useLanguage();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<CategoryType>(CategoryType.OTHER);
  const [tagsInput, setTagsInput] = useState("");
  const [favorite, setFavorite] = useState(false);
  const [folderId, setFolderId] = useState("");
  const [loadingAi, setLoadingAi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [lastAutofetchedUrl, setLastAutofetchedUrl] = useState("");

  useEffect(() => {
    if (editingBookmark) {
      setUrl(editingBookmark.url);
      setTitle(editingBookmark.title);
      setDescription(editingBookmark.description);
      setCategory(editingBookmark.category);
      setTagsInput(editingBookmark.tags.join(", "));
      setFavorite(editingBookmark.favorite);
      setFolderId(editingBookmark.folderId || "");
    } else {
      setUrl("");
      setTitle("");
      setDescription("");
      setCategory(CategoryType.OTHER);
      setTagsInput("");
      setFavorite(false);
      setFolderId("");
    }
    setErrorMsg("");
  }, [editingBookmark, isOpen]);

  const handleAiAutoFill = async () => {
    if (!url.trim() || !url.startsWith("http")) {
      setErrorMsg(language === "ar" ? "يرجى إدخال رابط يبدأ بـ http:// أو https://" : "Please input a valid URL starting with http:// or https://");
      return;
    }

    setLoadingAi(true);
    setErrorMsg("");
    try {
      const results = await AIService.analyzeUrl(url, language);
      setTitle(results.title || "");
      setDescription(results.description || "");
      setCategory(results.category || CategoryType.OTHER);
      setTagsInput((results.tags || []).join(", "));
    } catch (err: any) {
      setErrorMsg(t("aiError"));
    } finally {
      setLoadingAi(false);
    }
  };

  useEffect(() => {
    if (isOpen && !editingBookmark && url && url.startsWith("http") && url.includes(".") && url.length > 10 && url !== lastAutofetchedUrl && !loadingAi && !title) {
      const handler = setTimeout(() => {
        setLastAutofetchedUrl(url);
        handleAiAutoFill();
      }, 1500);
      return () => clearTimeout(handler);
    }
  }, [isOpen, url, editingBookmark, lastAutofetchedUrl, loadingAi, title]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!url.trim()) {
      setErrorMsg(language === "ar" ? "رابط الموقع مطلوب" : "URL is required");
      return;
    }
    if (!title.trim()) {
      setErrorMsg(language === "ar" ? "العنوان مطلوب" : "Title is required");
      return;
    }

    setSubmitting(true);
    try {
      const parsedTags = tagsInput
        .split(",")
        .map(tG => tG.trim().toLowerCase())
        .filter(tG => tG.length > 0);

      await onSave({
        id: editingBookmark?.id,
        url: url.trim(),
        title: title.trim(),
        description: description.trim(),
        category,
        tags: parsedTags,
        favorite,
        isBroken: editingBookmark?.isBroken || false,
        folderId: folderId || undefined
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save bookmark");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" id="add_bookmark_modal_backdrop">
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-lg rounded-2xl shadow-3xl overflow-hidden flex flex-col max-h-[90vh]" id="add_bookmark_modal">
        {/* Header */}
        <div className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between" id="modal_header">
          <h3 className="text-lg font-bold text-gray-950 dark:text-white font-sans" id="modal_title">
            {editingBookmark ? t("editBookmark") : t("addBookmark")}
          </h3>
          <button
            id="btn_modal_close"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-250/80"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4" id="modal_form">
          {errorMsg && (
            <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-900/40 p-3 rounded-lg text-rose-700 dark:text-rose-400 text-xs font-medium font-sans" id="modal_error_banner">
              {errorMsg}
            </div>
          )}

          {/* URL with AI Action */}
          <div className="space-y-1.5" id="form_group_url">
            <label htmlFor="input_bookmark_url" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("url")} *
            </label>
            <div className="flex gap-2" id="url_input_row">
              <input
                id="input_bookmark_url"
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right font-sans"
              />
              <button
                id="btn_bookmark_autofill"
                type="button"
                onClick={handleAiAutoFill}
                disabled={loadingAi}
                className="px-3.5 py-2.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 hover:bg-indigo-100 rounded-xl text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-60 cursor-pointer"
              >
                {loadingAi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-indigo-505" />}
                <span className="font-sans">{t("aiAutoFill").split(" ")[0]}</span>
              </button>
            </div>
          </div>

          {loadingAi && (
            <div className="p-4 bg-indigo-50/50 dark:bg-indigo-950/20 rounded-xl flex items-center gap-3" id="ai_autofill_overlay">
              <Loader2 className="h-5 w-5 text-indigo-600 animate-spin" />
              <p className="text-xs text-indigo-805 dark:text-indigo-300 leading-relaxed font-sans">{t("autoFillThinking")}</p>
            </div>
          )}

          {/* Title */}
          <div className="space-y-1.5" id="form_group_title">
            <label htmlFor="input_bookmark_title" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("title")} *
            </label>
            <input
              id="input_bookmark_title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Google Developer"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right font-sans"
            />
          </div>

          {/* Description */}
          <div className="space-y-1.5" id="form_group_desc">
            <label htmlFor="input_bookmark_desc" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("description")}
            </label>
            <textarea
              id="input_bookmark_desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ملخص محرر بالذكاء الاصطناعي..."
              rows={3}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right font-sans"
            />
          </div>

          {/* Category */}
          <div className="space-y-1.5" id="form_group_category">
            <label htmlFor="select_bookmark_category" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("category")}
            </label>
            <select
              id="select_bookmark_category"
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryType)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right font-sans cursor-pointer"
            >
              {Object.values(CategoryType).map((cat) => (
                <option key={cat} value={cat}>{t(`categories.${cat}`)}</option>
              ))}
            </select>
          </div>

          {/* Folder */}
          <div className="space-y-1.5" id="form_group_folder">
            <label htmlFor="select_bookmark_folder" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {language === "ar" ? "المجلد" : "Folder"}
            </label>
            <select
              id="select_bookmark_folder"
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right font-sans cursor-pointer"
            >
              <option value="">{t("noFolder")}</option>
              {folders
                ?.filter((f) => f.type === "bookmark" || f.type === "all")
                .map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
            </select>
          </div>

          {/* Tags */}
          <div className="space-y-1.5" id="form_group_tags">
            <label htmlFor="input_bookmark_tags" className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {t("tags")} (مفصولة بفاصلة)
            </label>
            <input
              id="input_bookmark_tags"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="tech, learning"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right font-sans"
            />
          </div>

          {/* Favorite */}
          <div className="flex items-center justify-between p-3.5 bg-gray-50 dark:bg-gray-850/20 rounded-xl border border-gray-100 dark:border-gray-800" id="form_group_favorite">
            <span className="text-sm font-semibold text-gray-800 dark:text-gray-205/90">{t("favorite")}</span>
            <input
              id="checkbox_bookmark_favorite"
              type="checkbox"
              checked={favorite}
              onChange={(e) => setFavorite(e.target.checked)}
              className="h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500 border-gray-300 dark:border-gray-700"
            />
          </div>

          {/* Live Preview Card */}
          <div className="space-y-2.5 pt-4 border-t border-gray-100 dark:border-gray-800" id="form_group_preview">
            <span className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider block">
              {language === "ar" ? "المعاينة المباشرة للبطاقة 🎯" : "Live Card Preview 🎯"}
            </span>
            <BookmarkCard
              bookmark={{
                id: "preview_modal",
                url: url,
                title: title || (language === "ar" ? "عنوان الرابط المباشر" : "Live Link Title"),
                description: description || (language === "ar" ? "سيتم توليد الوصف أو المعاينة بالذكاء الاصطناعي..." : "Description or preview will be extracted by AI..."),
                category: category,
                tags: tagsInput ? tagsInput.split(",").map(t => t.trim()).filter(Boolean) : [],
                favorite: favorite,
                isBroken: false,
                folderId: folderId || undefined,
                faviconUrl: url ? `https://www.google.com/s2/favicons?domain=${url.replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0]}&sz=128` : undefined,
                userId: "preview_user",
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
              }}
              folders={folders}
              isPreview={true}
              isLoadingPreview={loadingAi}
            />
          </div>

          {/* Actions */}
          <div className="p-4 border-t border-gray-150 dark:border-gray-800 bg-gray-50 dark:bg-gray-955 flex justify-end gap-3 -mx-6 -mb-6" id="modal_form_actions">
            <button
              id="btn_modal_cancel"
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-200 dark:border-gray-800 text-gray-750 dark:text-gray-300 text-xs font-semibold rounded-xl hover:bg-gray-100"
            >
              {t("cancel")}
            </button>
            <button
              id="btn_modal_submit"
              type="submit"
              disabled={submitting || loadingAi}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-750 text-white text-xs font-semibold rounded-xl shadow-md cursor-pointer flex items-center gap-1.5 transition disabled:opacity-50"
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
