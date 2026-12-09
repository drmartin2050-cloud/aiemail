/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Bookmark, CategoryType, Folder } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import { AIService } from "../services/api";
import { normalizeHttpUrl, deriveReadableTitleFromUrl, buildFaviconForUrl } from "../services/db";
import { analyzeUrlLocally } from "../services/localAiEngine";
import { BookmarkCard } from "../components/bookmarks/BookmarkCard";
import {
  Sparkles, Loader2, Save, Link2, FolderPlus, Tags, Heart,
  ShieldCheck, CheckCircle2, AlertCircle, Layers, ListPlus, Rocket
} from "lucide-react";

interface RegisterBookmarkPageProps {
  folders: Folder[];
  onSaveBookmark: (b: Omit<Bookmark, "id" | "createdAt" | "updatedAt" | "userId"> & { id?: string }) => Promise<any>;
  onNavigateToSection: (sec: string) => void;
}

export function RegisterBookmarkPage({
  folders,
  onSaveBookmark,
  onNavigateToSection
}: RegisterBookmarkPageProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";

  // Scoped internal tabs for Register Bookmark page
  const [innerTab, setInnerTab] = useState<"single" | "batch" | "presets">("single");

  // Single registration form state
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<CategoryType>(CategoryType.OTHER);
  const [tagsInput, setTagsInput] = useState("");
  const [favorite, setFavorite] = useState(false);
  const [folderId, setFolderId] = useState("");

  // Batch extraction state
  const [batchInput, setBatchInput] = useState("");
  const [batchFolderId, setBatchFolderId] = useState("");
  const [batchSaving, setBatchSaving] = useState(false);

  // Status states
  const [loadingAi, setLoadingAi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [lastAutofetchedUrl, setLastAutofetchedUrl] = useState("");

  const bookmarkFolders = folders.filter((f) => f.type === "bookmark" || f.type === "all");

  const handleAiAutoFill = async () => {
    const normalized = normalizeHttpUrl(url);
    if (!normalized || !normalized.includes(".")) {
      setErrorMsg(
        isAr
          ? "يرجى إدخال رابط موقع صالح مثل example.com أو https://example.com"
          : "Please enter a valid domain or URL like example.com"
      );
      return;
    }

    setLoadingAi(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const results = await AIService.analyzeUrl(normalized, language);
      if (results.title && !title.trim()) {
        setTitle(results.title);
      }
      if (results.description && !description.trim()) {
        setDescription(results.description);
      }
      if (results.category) {
        setCategory(results.category);
      }
      if (results.tags?.length && !tagsInput.trim()) {
        setTagsInput(results.tags.join(", "));
      }
      setSuccessMsg(
        isAr
          ? "🎉 تم استخلاص بيانات الموقع وتصنيفه بنجاح! اضغط على حفظ لإضافته."
          : "🎉 Site analyzed! Title, category, and tags filled automatically."
      );
    } catch {
      setErrorMsg(isAr ? "تعذر التحليل التلقائي، يمكنك حفظ الرابط مباشرة." : "Auto-analysis skipped; you can still save directly.");
    } finally {
      setLoadingAi(false);
    }
  };

  useEffect(() => {
    const normalized = normalizeHttpUrl(url);
    if (
      normalized &&
      normalized.includes(".") &&
      url.trim().length > 5 &&
      normalized !== lastAutofetchedUrl &&
      !loadingAi &&
      !title.trim()
    ) {
      const handler = setTimeout(() => {
        setLastAutofetchedUrl(normalized);
        handleAiAutoFill();
      }, 1500);
      return () => clearTimeout(handler);
    }
  }, [url, lastAutofetchedUrl, loadingAi, title]);

  const handleDirectPresetClick = (presetTitle: string, presetUrl: string, presetCat: CategoryType) => {
    setUrl(presetUrl);
    setTitle(presetTitle);
    setCategory(presetCat);
    setDescription(isAr ? "دخول مباشر مجاني مفضل." : "Instant quick launch bypass preset.");
    setTagsInput("free, tools, cloud");
    setErrorMsg("");
    setSuccessMsg(isAr ? "📋 تم ملء بيانات المنصة، اضغط حفظ بالأسفل!" : "📋 Preset selected, press save below!");
    setInnerTab("single");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const normalizedUrl = normalizeHttpUrl(url);
    if (!normalizedUrl) {
      setErrorMsg(isAr ? "حقل رابط الموقع مطلوب" : "Website URL is required");
      return;
    }

    const finalTitle = title.trim() || deriveReadableTitleFromUrl(normalizedUrl);
    if (!finalTitle) {
      setErrorMsg(isAr ? "حقل العنوان مطلوب" : "Title is required");
      return;
    }

    setSubmitting(true);
    try {
      const parsedTags = tagsInput
        .split(",")
        .map((tG) => tG.trim().toLowerCase())
        .filter((tG) => tG.length > 0);

      await onSaveBookmark({
        url: normalizedUrl,
        title: finalTitle,
        description: description.trim(),
        category,
        tags: parsedTags,
        favorite,
        isBroken: false,
        faviconUrl: buildFaviconForUrl(normalizedUrl),
        folderId: folderId || undefined
      });

      setSuccessMsg(
        isAr
          ? `✅ تم تسجيل وحفظ الموقع "${finalTitle}" بنجاح في قائمتك!`
          : `✅ Website "${finalTitle}" registered and saved successfully!`
      );

      setUrl("");
      setTitle("");
      setDescription("");
      setCategory(CategoryType.OTHER);
      setTagsInput("");
      setFavorite(false);
      setFolderId("");
      setLastAutofetchedUrl("");
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? "تعذر حفظ الرابط" : "Failed to register bookmark link"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBatchExtractAndSave = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    const raw = batchInput.trim();
    if (!raw) {
      setErrorMsg(isAr ? "الصق نصاً أو روابط أولاً." : "Paste text or links first.");
      return;
    }

    const matches =
      raw.match(/https?:\/\/[^\s"'<>]+|\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|dev|ai|app|co|me|edu|gov|sa|eg|info)(?:\/[^\s"'<>]*)?/gi) ||
      [];
    const uniqueNormalized = Array.from(new Set(matches.map((m) => normalizeHttpUrl(m)).filter(Boolean)));

    if (uniqueNormalized.length === 0) {
      setErrorMsg(isAr ? "لم يتم العثور على أي روابط صالحة داخل النص." : "No valid website URLs detected in text.");
      return;
    }

    setBatchSaving(true);
    try {
      let savedCount = 0;
      for (const linkUrl of uniqueNormalized) {
        const analyzed = analyzeUrlLocally(linkUrl, language);
        await onSaveBookmark({
          url: linkUrl,
          title: analyzed.title,
          description: analyzed.description,
          category: analyzed.category,
          tags: analyzed.tags,
          favorite: false,
          isBroken: false,
          faviconUrl: analyzed.faviconUrl,
          folderId: batchFolderId || undefined
        });
        savedCount++;
      }
      setBatchInput("");
      setSuccessMsg(
        isAr
          ? `✅ تم استخراج وتسجيل (${savedCount}) موقع جديد بنجاح دفعة واحدة!`
          : `✅ Extracted & saved (${savedCount}) new websites successfully!`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? "فشل الحفظ الجماعي" : "Batch save failed"));
    } finally {
      setBatchSaving(false);
    }
  };

  const previewUrl = normalizeHttpUrl(url);

  return (
    <div className="space-y-6" id="register_bookmark_view_root">
      {/* Header */}
      <div
        className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-gray-200 dark:border-gray-800 pb-4 gap-3"
        style={{ direction: isAr ? "rtl" : "ltr" }}
      >
        <div>
          <h2 className="font-sans font-black text-xl text-gray-950 dark:text-white flex items-center gap-2">
            <Link2 className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            <span>{isAr ? "تسجيل وحفظ موقع جديد 📥" : "Register & Save New Website"}</span>
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 font-sans">
            {isAr
              ? "أضف موقعاً واحداً أو دفعة روابط كاملة بذكاء — حتى لو كتبت اسم الدومين فقط مثل youtube.com."
              : "Save one site or batch-extract links effortlessly — works with bare domains like youtube.com too."}
          </p>
        </div>
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            onClick={() => onNavigateToSection("bookmarks")}
            className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            {isAr ? "عرض المواقع المحفوظة" : "View Saved Sites"}
          </button>
          <button
            type="button"
            onClick={() => onNavigateToSection("dashboard")}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition cursor-pointer"
          >
            {isAr ? "لوحة التحكم" : "Dashboard"}
          </button>
        </div>
      </div>

      {/* Mode Tabs inside Website Registration */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-800 pb-3" style={{ direction: isAr ? "rtl" : "ltr" }}>
        <button
          id="tab_register_single"
          type="button"
          onClick={() => setInnerTab("single")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
            innerTab === "single"
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          <span>{isAr ? "تسجيل موقع مباشر" : "Single Website Form"}</span>
        </button>

        <button
          id="tab_register_batch"
          type="button"
          onClick={() => setInnerTab("batch")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
            innerTab === "batch"
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          }`}
        >
          <ListPlus className="h-3.5 w-3.5" />
          <span>{isAr ? "استخلاص وحفظ دفعة روابط" : "Batch URL Extractor"}</span>
        </button>

        <button
          id="tab_register_presets"
          type="button"
          onClick={() => setInnerTab("presets")}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
            innerTab === "presets"
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          }`}
        >
          <Rocket className="h-3.5 w-3.5" />
          <span>{isAr ? "منصات مجانية سريعة" : "Quick Free Presets"}</span>
        </button>
      </div>

      {/* Feedback Alerts */}
      {errorMsg && (
        <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 p-4 rounded-xl text-rose-700 dark:text-rose-400 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-4 rounded-xl text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigateToSection("bookmarks")}
            className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 cursor-pointer shrink-0"
          >
            {isAr ? "فتح المواقع الآن" : "View Sites"}
          </button>
        </div>
      )}

      {/* TAB 1: SINGLE WEBSITE REGISTRATION */}
      {innerTab === "single" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm space-y-5" style={{ direction: isAr ? "rtl" : "ltr" }}>
          <h3 className="font-sans font-black text-xs text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <span>{isAr ? "نموذج التسجيل المباشر والذكي" : "Smart Website Registration Form"}</span>
          </h3>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* URL field */}
            <div className="space-y-1.5">
              <label htmlFor="register_url_input" className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                {isAr ? "رابط الموقع الالكتروني (URL) *" : "Website URL *"}
              </label>
              <div className="flex gap-2">
                <input
                  id="register_url_input"
                  type="text"
                  dir="ltr"
                  placeholder="https://example.com or youtube.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <button
                  type="button"
                  onClick={handleAiAutoFill}
                  disabled={loadingAi || !url.trim()}
                  className="px-3.5 py-2.5 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 rounded-xl text-xs font-sans font-black transition cursor-pointer shrink-0 border border-indigo-200 dark:border-indigo-900 flex items-center gap-1.5 disabled:opacity-50"
                >
                  {loadingAi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  <span>{isAr ? "استخلاص ذكي" : "AI Autofill"}</span>
                </button>
              </div>
            </div>

            {/* Title & Category */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                  {isAr ? "عنوان الموقع (يُملأ تلقائياً لو فارغ)" : "Title (auto-derived if empty)"}
                </label>
                <input
                  type="text"
                  placeholder={isAr ? "مثال: لوحة تحكم استوديو كانفا" : "e.g. Canva Design Studio"}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                  {isAr ? "التصنيف الرئيسي" : "Category"}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryType)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none cursor-pointer"
                >
                  <option value={CategoryType.WORK}>{isAr ? "عمل ومشاريع 💼" : "Work & Operations"}</option>
                  <option value={CategoryType.TECH}>{isAr ? "تقنية ومطورين 💻" : "Technology"}</option>
                  <option value={CategoryType.STUDY}>{isAr ? "تعليمي ودراسي 📚" : "Education"}</option>
                  <option value={CategoryType.ENTERTAINMENT}>{isAr ? "ترفيهي وشخصي 🎮" : "Entertainment"}</option>
                  <option value={CategoryType.OTHER}>{isAr ? "أخرى / عام 🌐" : "General"}</option>
                </select>
              </div>
            </div>

            {/* Folder & Tags */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-sans font-black text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                  <FolderPlus className="h-3.5 w-3.5 text-indigo-500" />
                  <span>{isAr ? "حفظ داخل مجلد مواقع" : "Save Inside Bookmark Folder"}</span>
                </label>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none cursor-pointer"
                >
                  <option value="">{isAr ? "بدون مجلد (الرئيسية)" : "No Folder"}</option>
                  {bookmarkFolders.map((folder) => (
                    <option key={folder.id} value={folder.id}>{folder.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-sans font-black text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                  <Tags className="h-3.5 w-3.5 text-indigo-500" />
                  <span>{isAr ? "الوسوم والتاجات (مفصولة بفاصلة)" : "Tags (Comma Separated)"}</span>
                </label>
                <input
                  type="text"
                  placeholder={isAr ? "مثال: تصميم, مجاني, ذكاء" : "e.g. design, free, ai"}
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                {isAr ? "الوصف وملاحظات الاستخدام" : "Notes & Description"}
              </label>
              <textarea
                placeholder={isAr ? "اكتب أي ملاحظة أو تفاصيل عن الموقع..." : "Custom notes or details..."}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none"
              />
            </div>

            {/* Live Preview Card */}
            <div className="space-y-2.5 pt-4 border-t border-gray-100 dark:border-gray-800">
              <span className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                {isAr ? "المعاينة الحية للبطاقة قبل الحفظ" : "Live Card Preview"}
              </span>
              <BookmarkCard
                bookmark={{
                  id: "preview_page",
                  url: previewUrl,
                  title: title || deriveReadableTitleFromUrl(previewUrl) || (isAr ? "عنوان الرابط المباشر" : "Live Link Title"),
                  description: description || (isAr ? "سيتم توليد الوصف تلقائياً عند التحليل..." : "Description auto-filled on analysis..."),
                  category,
                  tags: tagsInput ? tagsInput.split(",").map((x) => x.trim()).filter(Boolean) : [],
                  favorite,
                  isBroken: false,
                  folderId: folderId || undefined,
                  faviconUrl: buildFaviconForUrl(previewUrl),
                  userId: "preview_user",
                  createdAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString()
                }}
                folders={folders}
                isPreview={true}
                isLoadingPreview={loadingAi}
              />
            </div>

            {/* Submit bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-800 gap-4">
              <label className="flex items-center gap-2 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={favorite}
                  onChange={(e) => setFavorite(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                />
                <span className="text-xs font-sans font-black text-gray-700 dark:text-gray-300 flex items-center gap-1">
                  <Heart className={`h-4 w-4 ${favorite ? "fill-pink-500 text-pink-500" : "text-gray-400"}`} />
                  {isAr ? "إضافة فورية لقائمة المفضلة" : "Mark as Favorite"}
                </span>
              </label>

              <button
                id="btn_register_bookmark_submit"
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-sans font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition"
              >
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>{isAr ? "تسجيل وحفظ الموقع الآن" : "Save and Register Website"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: BATCH LINK EXTRACTOR */}
      {innerTab === "batch" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm space-y-4" style={{ direction: isAr ? "rtl" : "ltr" }}>
          <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
            <Layers className="h-5 w-5" />
            <h3 className="font-sans font-black text-sm text-gray-950 dark:text-white">
              {isAr ? "استخلاص وحفظ عدة مواقع دفعة واحدة" : "Extract & Register Multiple Websites"}
            </h3>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 font-sans">
            {isAr
              ? "الصق أي نص يحتوي على روابط أو دومينات (سطر لكل رابط أو فقرة نصية) وسيتم استخراجها وتصنيفها وحفظها تلقائياً."
              : "Paste lines or text containing any domains/URLs; every link will be extracted, classified, and saved automatically."}
          </p>

          <textarea
            value={batchInput}
            onChange={(e) => setBatchInput(e.target.value)}
            rows={7}
            dir="ltr"
            placeholder={"https://github.com\nnotion.so\nconsole.groq.com"}
            className="w-full px-4 py-3 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl text-xs font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <select
              value={batchFolderId}
              onChange={(e) => setBatchFolderId(e.target.value)}
              className="px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none cursor-pointer"
            >
              <option value="">{isAr ? "بدون مجلد (الرئيسية)" : "No Folder"}</option>
              {bookmarkFolders.map((folder) => (
                <option key={folder.id} value={folder.id}>{folder.name}</option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleBatchExtractAndSave}
              disabled={batchSaving}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-md"
            >
              {batchSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ListPlus className="h-4 w-4" />}
              <span>{isAr ? "استخراج وحفظ جميع المواقع" : "Extract & Save All Websites"}</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 3: QUICK FREE PRESETS */}
      {innerTab === "presets" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 space-y-4" style={{ direction: isAr ? "rtl" : "ltr" }}>
          <h4 className="font-sans font-black text-sm text-indigo-700 dark:text-indigo-400 flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            <span>{isAr ? "منصات وأدوات مجانية جاهزة للتسجيل الفوري" : "Ready-to-Save Free Platforms"}</span>
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-sans text-xs">
            <div className="p-4 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl space-y-2.5">
              <div className="flex justify-between items-center gap-2">
                <span className="font-extrabold text-gray-900 dark:text-white">Canva Studio 🌸</span>
                <button
                  type="button"
                  onClick={() => handleDirectPresetClick("Canva Design Studio", "https://canva.com", CategoryType.ENTERTAINMENT)}
                  className="px-2.5 py-1 bg-indigo-600 text-white text-[10px] font-bold rounded-lg cursor-pointer hover:bg-indigo-700"
                >
                  {isAr ? "تعبئة وحفظ" : "Load & Save"}
                </button>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                {isAr ? "منصة التصميم المجانية للصور والعروض." : "Free graphic & presentation studio."}
              </p>
            </div>

            <div className="p-4 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl space-y-2.5">
              <div className="flex justify-between items-center gap-2">
                <span className="font-extrabold text-gray-900 dark:text-white">Groq AI Console ⚡</span>
                <button
                  type="button"
                  onClick={() => handleDirectPresetClick("Groq Cloud API Console", "https://console.groq.com/keys", CategoryType.TECH)}
                  className="px-2.5 py-1 bg-indigo-600 text-white text-[10px] font-bold rounded-lg cursor-pointer hover:bg-indigo-700"
                >
                  {isAr ? "تعبئة وحفظ" : "Load & Save"}
                </button>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                {isAr ? "مفاتيح Groq المجانية لتشغيل نماذج الذكاء السريعة." : "Fast free Groq API keys console."}
              </p>
            </div>

            <div className="p-4 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-xl space-y-2.5">
              <div className="flex justify-between items-center gap-2">
                <span className="font-extrabold text-gray-900 dark:text-white">Supabase Console 🗄️</span>
                <button
                  type="button"
                  onClick={() => handleDirectPresetClick("Supabase Database Dashboard", "https://supabase.com/dashboard", CategoryType.TECH)}
                  className="px-2.5 py-1 bg-indigo-600 text-white text-[10px] font-bold rounded-lg cursor-pointer hover:bg-indigo-700"
                >
                  {isAr ? "تعبئة وحفظ" : "Load & Save"}
                </button>
              </div>
              <p className="text-[11px] text-gray-500 dark:text-gray-400">
                {isAr ? "لوحة إدارة قواعد بيانات PostgreSQL السحابية." : "Hosted Postgres & Supabase projects console."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
