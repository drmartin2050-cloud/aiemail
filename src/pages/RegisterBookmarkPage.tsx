/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Bookmark, CategoryType, Folder } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import { AIService } from "../services/api";
import { BookmarkCard } from "../components/bookmarks/BookmarkCard";
import { 
  Sparkles, Loader2, Save, Link2, FolderPlus, Tags, Heart, 
  HelpCircle, ExternalLink, ShieldCheck, Cpu, Globe, Rocket, CheckCircle2,
  AlertCircle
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
  const { t, language } = useLanguage();
  const isAr = language === "ar";

  // Form parameters
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<CategoryType>(CategoryType.OTHER);
  const [tagsInput, setTagsInput] = useState("");
  const [favorite, setFavorite] = useState(false);
  const [folderId, setFolderId] = useState("");
  
  // Status states
  const [loadingAi, setLoadingAi] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [lastAutofetchedUrl, setLastAutofetchedUrl] = useState("");

  const bookmarkFolders = folders.filter(f => f.type === "bookmark" || f.type === "all");

  const handleAiAutoFill = async () => {
    if (!url.trim() || !url.startsWith("http")) {
      setErrorMsg(
        isAr 
          ? "يرجى إدخال رابط صالح يبدأ بـ http:// أو https:// للتحليل الذكي." 
          : "Please input a valid URL starting with http:// or https://"
      );
      return;
    }

    setLoadingAi(true);
    setErrorMsg("");
    setSuccessMsg("");
    
    try {
      const results = await AIService.analyzeUrl(url, language);
      setTitle(results.title || "");
      setDescription(results.description || "");
      setCategory(results.category || CategoryType.OTHER);
      setTagsInput((results.tags || []).join(", "));
      setSuccessMsg(
        isAr 
          ? "🎉 جلب البيانات نجح! تم ملء العنوان، التصنيف، والتاجات تلقائياً بمساعدة الذكاء الاصطناعي." 
          : "🎉 Page analyzed successfully! Title, tags, and category filled from live meta nodes."
      );
    } catch (err: any) {
      setErrorMsg(isAr ? "لم نتمكن من جلب بيانات الموقع تلقائياً. يرجى كتابتها يدوياً." : "Failed to parse meta. Please write details manually.");
    } finally {
      setLoadingAi(false);
    }
  };

  useEffect(() => {
    if (url && url.startsWith("http") && url.includes(".") && url.length > 10 && url !== lastAutofetchedUrl && !loadingAi && !title) {
      const handler = setTimeout(() => {
        setLastAutofetchedUrl(url);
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
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!url.trim()) {
      setErrorMsg(isAr ? "حقل رابط الموقع مطلوب" : "URL is required");
      return;
    }
    if (!title.trim()) {
      setErrorMsg(isAr ? "حقل العنوان مطلوب" : "Title is required");
      return;
    }

    setSubmitting(true);
    try {
      const parsedTags = tagsInput
        .split(",")
        .map(tG => tG.trim().toLowerCase())
        .filter(tG => tG.length > 0);

      await onSaveBookmark({
        url: url.trim(),
        title: title.trim(),
        description: description.trim(),
        category,
        tags: parsedTags,
        favorite,
        isBroken: false,
        folderId: folderId || undefined
      });

      setSuccessMsg(isAr ? "✅ تم تسجيل وحفظ الرابط بنجاح في مجموعتك الشخصية!" : "✅ Bookmark registered and saved successfully inside your deck!");
      
      // Reset form variables
      setUrl("");
      setTitle("");
      setDescription("");
      setCategory(CategoryType.OTHER);
      setTagsInput("");
      setFavorite(false);
      setFolderId("");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to register bookmark link");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6" id="register_bookmark_view_root">
      
      {/* Title Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-gray-100 dark:border-gray-800 pb-4 text-right" style={{ direction: isAr ? "rtl" : "ltr" }}>
        <div>
          <h2 className="font-sans font-black text-xl text-gray-950 dark:text-white flex items-center gap-2">
            <Link2 className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            <span>{isAr ? "تسجيل وحفظ رابط جديد 📥" : "Register & Record Web Address"}</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1 font-sans">
            {isAr 
              ? "قم بحفظ وتنظيم روابطك ومواقعك الهامة مع الفئات والمجلدات ونقاط الـ SSO المشتركة." 
              : "Formally save web destinations with smart categorization and direct launch integrations."}
          </p>
        </div>
        <button
          onClick={() => onNavigateToSection("dashboard")}
          className="mt-3 md:mt-0 px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-300 rounded-xl text-xs font-bold transition select-none flex items-center justify-center gap-1.5 self-start"
        >
          {isAr ? "الرجوع للوحة التحكم ←" : "Back to Dashboard ←"}
        </button>
      </div>

      {/* Main Grid: Form Left, Presets/Direct Access Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" style={{ direction: isAr ? "rtl" : "ltr" }}>
        
        {/* Column 1: The Form (8 cols) */}
        <div className="col-span-1 lg:col-span-7 bg-white dark:bg-gray-900 border border-gray-150/80 dark:border-gray-800/80 rounded-2xl p-6 shadow-sm space-y-5 text-right">
          
          <h3 className="font-sans font-black text-xs text-indigo-600 dark:text-indigo-400 uppercase tracking-widest flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <span>{isAr ? "نموذج التسجيل المباشر والذكي" : "Immediate Link Registration form"}</span>
          </h3>

          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Feedback messages */}
            {errorMsg && (
              <div className="bg-rose-50 dark:bg-rose-950/20 border border-rose-200/50 dark:border-rose-900/40 p-4 rounded-xl text-rose-700 dark:text-rose-400 text-xs font-semibold leading-relaxed flex items-center gap-2">
                <AlertCircle className="h-4.5 w-4.5 text-rose-500 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-250/30 dark:border-emerald-900/40 p-4 rounded-xl text-emerald-700 dark:text-emerald-400 text-xs font-bold leading-relaxed flex items-center gap-2">
                <CheckCircle2 className="h-4.5 w-4.5 text-emerald-500 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* URL field with AI assistance */}
            <div className="space-y-1.5">
              <label className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                {isAr ? "رابط الموقع الالكتروني (URL) *" : "Website URL *"}
              </label>
              <div className="flex gap-2">
                <input
                  type="url"
                  placeholder="https://example.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={handleAiAutoFill}
                  disabled={loadingAi || !url}
                  className="px-3.5 py-2.5 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-650 dark:text-indigo-400 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none shrink-0 border border-indigo-100 dark:border-indigo-950 flex items-center gap-1.5"
                >
                  {loadingAi ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-4.5 w-4.5" />
                  )}
                  <span>{isAr ? "استخلاص ذكي 🪄" : "AI Autofill"}</span>
                </button>
              </div>
            </div>

            {/* Title & Description */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                  {isAr ? "عنوان الموقع المرجعي *" : "Title *"}
                </label>
                <input
                  type="text"
                  placeholder={isAr ? "مثال: لوحة تحكم استوديو كانفا" : "e.g. Canva Design Studio"}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                  {isAr ? "التصنيف الرئيسي" : "Category"}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryType)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none"
                >
                  <option value={CategoryType.WORK}>{isAr ? "عمل ومشاريع 💼" : "Work & Operations"}</option>
                  <option value={CategoryType.TECH}>{isAr ? "تقنية ومطورين 💻" : "Technology"}</option>
                  <option value={CategoryType.STUDY}>{isAr ? "تعليمي ودراسي 📚" : "Education"}</option>
                  <option value={CategoryType.ENTERTAINMENT}>{isAr ? "ترفيهي وشخصي 🎮" : "Entertainment"}</option>
                  <option value={CategoryType.OTHER}>{isAr ? "أخرى / عام 🌐" : "General"}</option>
                </select>
              </div>
            </div>

            {/* Folder selection & tags input */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300 flex items-center gap-1.5 justify-end">
                  <FolderPlus className="h-3.5 w-3.5 text-indigo-500" />
                  <span>{isAr ? "حفظ داخل مجلد" : "Folder Mapping"}</span>
                </label>
                <select
                  value={folderId}
                  onChange={(e) => setFolderId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none"
                >
                  <option value="">{isAr ? "بدون مجلد (الرئيسية)" : "No Folder"}</option>
                  {bookmarkFolders.map(folder => (
                    <option key={folder.id} value={folder.id}>{folder.name}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300 flex items-center gap-1.5 justify-end">
                  <Tags className="h-3.5 w-3.5 text-indigo-500" />
                  <span>{isAr ? "الوسوم والتاجات (مفصولة بفاصلة)" : "Tags (Comma Separated)"}</span>
                </label>
                <input
                  type="text"
                  placeholder={isAr ? "مثال: تصميم, مجاني, ذكاء_اصطناعي" : "e.g. design, free, design_tools"}
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 text-gray-905 dark:text-white rounded-xl text-xs font-sans focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Description Textarea */}
            <div className="space-y-1.5">
              <label className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                {isAr ? "الوصف وملاحظات الاستخدام" : "Notes & Description"}
              </label>
              <textarea
                placeholder={isAr ? "اكتب أي ملاحظة أو حساب مخصص لهذا الموقع هنا..." : "Any custom notes, user accounts or comments..."}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-3.5 py-2.5 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-xs font-sans focus:outline-none"
              />
            </div>

            {/* Live Preview Card */}
            <div className="space-y-2.5 pt-4 border-t border-gray-100 dark:border-gray-800">
              <span className="block text-xs font-sans font-black text-gray-700 dark:text-gray-300">
                {isAr ? "المعاينة الحية للبطاقة قبل الحفظ 🎯" : "Live Visual Card Preview 🎯"}
              </span>
              <BookmarkCard
                bookmark={{
                  id: "preview_page",
                  url: url,
                  title: title || (isAr ? "عنوان الرابط المباشر" : "Live Link Title"),
                  description: description || (isAr ? "سيتم توليد الوصف بمجرد إدخال الرابط عبر Groq AI..." : "Description will be parsed via Groq AI automatically..."),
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

            {/* Favorite status & submit container */}
            <div className="flex flex-col sm:flex-row items-center justify-between pt-4 border-t border-gray-100 dark:border-gray-800 gap-4">
              <label className="flex items-center gap-2 select-none cursor-pointer">
                <input
                  type="checkbox"
                  checked={favorite}
                  onChange={(e) => setFavorite(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-505 focus:ring-indigo-500 focus:outline-none h-4 w-4"
                />
                <span className="text-xs font-sans font-black text-gray-700 dark:text-gray-300 flex items-center gap-1">
                  <Heart className={`h-4 w-4 ${favorite ? "fill-pink-500 text-pink-500" : "text-gray-400"}`} />
                  {isAr ? "إضافة فورية لقائمة المفضلة" : "Mark as Absolute Favorite"}
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-sans font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>{isAr ? "تسجيل وحفظ الرابط 📥" : "Save and Register Link"}</span>
              </button>
            </div>

          </form>
        </div>

        {/* Column 2: The Quick Entry & Bypass Sandbox (5 cols) */}
        <div className="col-span-1 lg:col-span-5 space-y-6">
          
          {/* Direct Free Access Guidelines */}
          <div className="bg-gradient-to-br from-indigo-500/5 to-transparent border border-indigo-150/40 dark:border-indigo-900 rounded-2xl p-5 space-y-4 text-right">
            <h4 className="font-sans font-black text-xs text-indigo-700 dark:text-indigo-400 flex items-center gap-2 justify-end">
              <ShieldCheck className="h-4.5 w-4.5 text-emerald-500" />
              <span>{isAr ? "دخول مجاني مباشر للخدمات (Free Pass)" : "Free Direct Sandbox gate"}</span>
            </h4>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 font-sans leading-relaxed">
              {isAr 
                ? "هل تريد تسجيل الدخول المجاني وسرعة استخدام أجهزة التطوير وكانفا واستوديو جوجل مجاناً؟ استخدم أدلتنا المفصلة للولوج بدون فواتير:" 
                : "Generate direct tokens to unlock AI engines and templates completely for free under direct endpoints."}
            </p>

            <div className="space-y-3 font-sans text-xs">
              
              {/* Canva pass */}
              <div className="p-3 bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 rounded-xl space-y-2">
                <div className="flex justify-between items-center">
                  <button
                    onClick={() => handleDirectPresetClick("Canva Design Studio", "https://canva.com", CategoryType.ENTERTAINMENT)}
                    className="p-1 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-[10px] text-indigo-750 font-bold rounded-lg cursor-pointer"
                  >
                    {isAr ? "تسجيل الرابط فوراً 📥" : "Save Link"}
                  </button>
                  <span className="font-extrabold text-gray-800 dark:text-white">قالب استوديو Canva المجاني 🌸</span>
                </div>
                <p className="text-[10px] text-gray-400 leading-relaxed">
                  {isAr 
                    ? "بوابة التصاميم المجانية. يمكنك استخدام الإيميلات المؤقتة من قسم لوحة النشر والتجهيز لفتح حسابات مجانية وتصدير التصاميم دون الحاجة لبطاقات ائتمان." 
                    : "Create throws, generate files, and use sandbox credits without subscription walls."}
                </p>
                <div className="pt-1 flex justify-end">
                  <a href="https://canva.com" target="_blank" rel="noopener noreferrer" className="text-[10px] text-indigo-600 hover:underline flex items-center gap-1 font-bold">
                    <span>{isAr ? "انتقال مباشر للخدمة ↗" : "Launch live Canva ↗"}</span>
                  </a>
                </div>
              </div>

              {/* Groq Cloud AI Console */}
              <div className="p-3 bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 rounded-xl space-y-2">
                <div className="flex justify-between items-center">
                  <button
                    onClick={() => handleDirectPresetClick("Groq Cloud API Console", "https://console.groq.com/keys", CategoryType.TECH)}
                    className="p-1 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-[10px] text-indigo-750 font-bold rounded-lg cursor-pointer"
                  >
                    {isAr ? "تسجيل الرابط فوراً 📥" : "Save Link"}
                  </button>
                  <span className="font-extrabold text-gray-800 dark:text-white">منصة Groq للذكاء الاصطناعي ⚡</span>
                </div>
                <p className="text-[10px] text-gray-400 leading-relaxed">
                  {isAr 
                    ? "بوابتك للحصول على مفاتيح Groq API وتشغيل نماذج GPT-OSS 120B و Qwen 3 المجانية فائقة السرعة، ثم تسجيلها مباشرة في سجل التوكينات بالتطبيق." 
                    : "Get fast Groq API developer keys for GPT-OSS 120B & Qwen 3 free models and register them in the Tokens Vault."}
                </p>
                <div className="pt-1 flex justify-end">
                  <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="text-[10px] text-indigo-600 hover:underline flex items-center gap-1 font-bold">
                    <span>{isAr ? "انتقال مباشر لـ Groq Console ↗" : "Launch Groq Console ↗"}</span>
                  </a>
                </div>
              </div>

              {/* Free Deployments platforms */}
              <div className="p-3 bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 rounded-xl space-y-2">
                <div className="flex justify-between items-center">
                  <button
                    onClick={() => handleDirectPresetClick("Netlify Drop Publisher", "https://netlify.com/drop", CategoryType.WORK)}
                    className="p-1 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-[10px] text-indigo-750 font-bold rounded-lg cursor-pointer"
                  >
                    {isAr ? "تسجيل الرابط فوراً 📥" : "Save Link"}
                  </button>
                  <span className="font-extrabold text-gray-800 dark:text-white">منصة Netlify drop للنشر الحر 🚀</span>
                </div>
                <p className="text-[10px] text-gray-400 leading-relaxed">
                  {isAr 
                    ? "أسرع بوابه مجانية لرفع مواقع الـ SPA بدون أكواد أو تشغيل من الموبايل. ارفع ملف ZIP وسجل رابطك فوراً لتشغيله باسمك!" 
                    : "Host the exported application instantly by drag-and-dropping zip structures."}
                </p>
                <div className="pt-1 flex justify-end">
                  <a href="https://netlify.com/drop" target="_blank" rel="noopener noreferrer" className="text-[10px] text-indigo-600 hover:underline flex items-center gap-1 font-bold">
                    <span>{isAr ? "انتقال مباشر للخدمة ↗" : "Launch live Netlify ↗"}</span>
                  </a>
                </div>
              </div>

            </div>
          </div>

          {/* Prompting instruction card */}
          <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-4 space-y-1.5 text-right font-sans text-xs text-emerald-800 dark:text-emerald-400">
            <span className="font-bold block">💡 {isAr ? "أين يتم حفظ روابطك المسجلة؟" : "Where are your registered links stored?"}</span>
            <p className="text-[11px] text-gray-500 dark:text-gray-405 leading-relaxed">
              {isAr 
                ? "كل رابط تقوم بحفظه هنا يتم نقله وترتيبه مباشرة في لوحة تحكّم الموقع. يمكنك إقرانه بفولدر ومراقبته عبر قسم 'تصفية سريعة' أو فحصه بشكل آلي بالذكاء الاصطناعي لمعرفة إذا كان معطلاً أم فعالاً ومصادقته بالكامل!" 
                : "Every registered bookmark instantly populates the server cache. They are editable, groupable by folders, and dynamically scanned by diagnostic processes."}
            </p>
          </div>

        </div>

      </div>

    </div>
  );
}
