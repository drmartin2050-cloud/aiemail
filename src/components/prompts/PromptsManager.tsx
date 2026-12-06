/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { AIPrompt } from "../../types";
import { AIService } from "../../services/api";
import { 
  Sparkles, Plus, Search, Filter, Copy, Check, Edit3, Trash2, 
  HelpCircle, RefreshCw, X, Save, Layers, User, ExternalLink, ArrowRight, BookOpen
} from "lucide-react";

interface PromptsManagerProps {
  prompts: AIPrompt[];
  onSavePrompt: (p: Omit<AIPrompt, "id" | "createdAt"> & { id?: string }) => Promise<any>;
  onDeletePrompt: (id: string) => Promise<any>;
  activeEmail: string;
}

export function PromptsManager({
  prompts,
  onSavePrompt,
  onDeletePrompt,
  activeEmail
}: PromptsManagerProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";

  // Form states (Add/Edit)
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [promptText, setPromptText] = useState("");
  const [targetProvider, setTargetProvider] = useState("gemini");
  const [categoryAr, setCategoryAr] = useState("");
  const [categoryEn, setCategoryEn] = useState("");

  const [arabicPromptText, setArabicPromptText] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const translationTimeoutRef = useRef<any>(null);
  const lastTranslatedTextRef = useRef<string>("");

  useEffect(() => {
    if (!arabicPromptText.trim()) {
      return;
    }

    if (arabicPromptText === lastTranslatedTextRef.current) {
      return;
    }

    if (translationTimeoutRef.current) {
      clearTimeout(translationTimeoutRef.current);
    }

    setIsTranslating(true);

    translationTimeoutRef.current = setTimeout(async () => {
      try {
        const result = await AIService.translateText(arabicPromptText);
        setPromptText(result);
        lastTranslatedTextRef.current = arabicPromptText;
      } catch (err) {
        console.error("Auto translation error", err);
      } finally {
        setIsTranslating(false);
      }
    }, 1200);

    return () => {
      if (translationTimeoutRef.current) {
        clearTimeout(translationTimeoutRef.current);
      }
    };
  }, [arabicPromptText]);

  const handleManualTranslate = async () => {
    if (!arabicPromptText.trim()) {
      triggerToast(isAr ? "الرجاء كتابة نص بالعربية أولاً للترجمة." : "Please type some Arabic text first to translate.");
      return;
    }

    setIsTranslating(true);
    if (translationTimeoutRef.current) {
      clearTimeout(translationTimeoutRef.current);
    }

    try {
      const result = await AIService.translateText(arabicPromptText);
      setPromptText(result);
      lastTranslatedTextRef.current = arabicPromptText;
      triggerToast(isAr ? "✨ تمت الترجمة بنجاح ووفرنا التوكنز!" : "✨ Successfully translated while conserving tokens!");
    } catch (err) {
      triggerToast(isAr ? "خطأ في الاتصال بمترجم الذكاء الاصطناعي." : "Communication error with AI translator.");
    } finally {
      setIsTranslating(false);
    }
  };

  // Filter and search states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProvider, setSelectedProvider] = useState("all");
  
  // Notification & confirm states
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const handleEditClick = (p: AIPrompt) => {
    setEditingId(p.id);
    setTitleAr(p.titleAr);
    setTitleEn(p.titleEn);
    setPromptText(p.promptText);
    setArabicPromptText("");
    lastTranslatedTextRef.current = "";
    setTargetProvider(p.targetProvider);
    setCategoryAr(p.categoryAr);
    setCategoryEn(p.categoryEn);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditingId(null);
    setTitleAr("");
    setTitleEn("");
    setPromptText("");
    setArabicPromptText("");
    lastTranslatedTextRef.current = "";
    setTargetProvider("gemini");
    setCategoryAr("");
    setCategoryEn("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleAr.trim() || !titleEn.trim() || !promptText.trim()) {
      triggerToast(isAr ? "يرجى ملء الحقول الإلزامية." : "Please fill in all required fields.");
      return;
    }

    try {
      const payload: Omit<AIPrompt, "id" | "createdAt"> & { id?: string } = {
        titleAr: titleAr.trim(),
        titleEn: titleEn.trim(),
        promptText: promptText.trim(),
        targetProvider: targetProvider,
        categoryAr: categoryAr.trim() || (isAr ? "عام" : "General"),
        categoryEn: categoryEn.trim() || (isAr ? "عام" : "General"),
      };

      if (editingId) {
        payload.id = editingId;
      }

      await onSavePrompt(payload);
      triggerToast(isAr ? "تم حفظ البرومبت بنجاح!" : "Prompt saved successfully!");
      handleCancel();
    } catch (err) {
      triggerToast(isAr ? "خطأ أثناء حفظ التعديل." : "Error saving changes.");
    }
  };

  const handleDeleteConfirm = async (id: string) => {
    try {
      await onDeletePrompt(id);
      setConfirmDeleteId(null);
      triggerToast(isAr ? "تم حذف البرومبت." : "Prompt deleted successfully.");
    } catch (err) {
      triggerToast(isAr ? "خطأ أثناء الحذف." : "Error deleting prompt.");
    }
  };

  const handleCopyPrompt = async (p: AIPrompt) => {
    let textToCopy = p.promptText;

    // Smart contextual prompt variable parsing:
    // If the prompt contains variables or needs to incorporate the active SSO email,
    // we can append it dynamically for a premium developer workflow!
    if (activeEmail) {
      textToCopy = `[Proxy Gateway Account Configured: ${activeEmail}]\n\n${textToCopy}`;
    }

    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedId(p.id);
      setTimeout(() => setCopiedId(null), 2500);
      triggerToast(
        isAr 
          ? `📋 تم نسخ البرومبت الإنجليزي بنجاح! ${activeEmail ? `ومعه توجيه بريد العبور (${activeEmail}) جاهز للصق.` : ""}`
          : `📋 English Prompt copied successfully! ${activeEmail ? `Enriched with your active SSO email proxy variables.` : ""}`
      );
    } catch (err) {
      triggerToast(isAr ? "فشل النسخ التلقائي." : "Copy process failed.");
    }
  };

  // List of unique providers compiled dynamically
  const providers = [
    { key: "all", labelAr: "الكل", labelEn: "All Systems" },
    { key: "gemini", labelAr: "Google Gemini", labelEn: "Google Gemini" },
    { key: "chatgpt", labelAr: "OpenAI ChatGPT", labelEn: "OpenAI ChatGPT" },
    { key: "openai", labelAr: "OpenAI API / LLMs", labelEn: "OpenAI / LLMs" },
    { key: "groq", labelAr: "Groq Console", labelEn: "Groq Console" },
    { key: "claude", labelAr: "Anthropic Claude", labelEn: "Anthropic Claude" }
  ];

  // Filters logic
  const filteredPrompts = prompts.filter(p => {
    const matchesProvider = selectedProvider === "all" || p.targetProvider.toLowerCase() === selectedProvider.toLowerCase();
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      p.titleAr.toLowerCase().includes(query) ||
      p.titleEn.toLowerCase().includes(query) ||
      p.promptText.toLowerCase().includes(query) ||
      p.categoryAr.toLowerCase().includes(query) ||
      p.categoryEn.toLowerCase().includes(query);
    return matchesProvider && matchesSearch;
  });

  return (
    <div className="space-y-6" id="prompts_manager_root">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div 
          className="fixed bottom-6 left-6 z-50 p-4 max-w-sm rounded-2xl bg-slate-900 border border-indigo-500/35 text-white shadow-2xl animate-fade-in flex items-center gap-3"
          id="toast_panel_prompts"
        >
          <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 shrink-0">
            <Sparkles className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="text-xs text-gray-200 font-sans leading-snug">{toastMessage}</p>
        </div>
      )}

      {/* Hero Header Card */}
      <div 
        className="p-6 rounded-3xl bg-gradient-to-br from-indigo-900 via-indigo-950 to-slate-950 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
        id="prompts_header_banner"
      >
        <div className="space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-xs font-semibold text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{isAr ? "بنك وقوالب البرومبات الاحترافية" : "Professional Prompt Engineering Bank"}</span>
          </div>
          <h1 className="text-2xl font-sans font-extrabold tracking-tight">
            {isAr ? "مركز تحرير وتطوير البرومبات الذكي" : "The Intelligent Prompts Master Hub"}
          </h1>
          <p className="text-xs text-indigo-200/80 max-w-xl font-sans leading-relaxed">
            {isAr 
              ? "نظم برومباتك باللغة الإنجليزية للوصول لأفضل مخرجات من محركات الذكاء الاصطناعي (ChatGPT, Gemini, Groq, Claude). يمكنك الإضافة والتعديل والبحث، مع ربطها تلقائياً بحساب الدخول النشط لديك."
              : "Access robust English prompt frameworks with Arabic titles and instructions. Edit existing models, compose your own specialized algorithms, and bind them with active session credentials on-the-fly."}
          </p>
        </div>

        {activeEmail && (
          <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 px-4 py-3 rounded-2xl shrink-0">
            <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <div className="min-w-0">
              <p className="text-[10px] text-emerald-400 font-mono font-bold uppercase tracking-wider">
                {isAr ? "حساب العبور النشط" : "ACTIVE SSO SOUGHT"}
              </p>
              <p className="text-xs font-mono text-emerald-100 truncate max-w-[150px]">{activeEmail}</p>
            </div>
          </div>
        )}
      </div>

      {/* CRUD Builder/Form Section (Expandable Accordion) */}
      <div className="bg-white dark:bg-gray-900 rounded-3xl border border-gray-150 dark:border-gray-800 shadow-sm overflow-hidden">
        <div 
          className="p-5 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between bg-gray-50/50 dark:bg-gray-900/40 cursor-pointer"
          onClick={() => {
            if (!isEditing) {
              setIsEditing(true);
            } else if (editingId === null) {
              setIsEditing(false);
            }
          }}
        >
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
              <Plus className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-sans font-bold text-gray-900 dark:text-white">
                {isEditing 
                  ? (editingId ? (isAr ? "تعديل البرومبت الحالي" : "Edit Selected Prompt") : (isAr ? "إنشاء برومبت ذكي جديد" : "Compose Fresh Prompt Framework"))
                  : (isAr ? "اضغط هنا لإضافة برومبت مخصص للنماذج" : "Click to Create or Append Custom Prompt Formula")}
              </h3>
              <p className="text-xs text-gray-400 dark:text-gray-500 font-sans">
                {isEditing ? (isAr ? "املأ الحقول لتحديث قاعدة البيانات الفورية" : "Review configurations for high efficiency models") : (isAr ? "يمكنك إضافة برومبتات جديدة بالإنجليزية مع تصنيفها وتحديد نموذجها المفضل" : "Specify provider target, custom categories, and direct prompt body")}
              </p>
            </div>
          </div>

          {!isEditing && (
            <button 
              type="button"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-sans text-xs font-bold transition duration-200 cursor-pointer"
            >
              {isAr ? "إضافة برومبت +" : "Write New +"}
            </button>
          )}
        </div>

        {isEditing && (
          <form onSubmit={handleSubmit} className="p-6 space-y-4 font-sans text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Arabic Title */}
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5 uppercase">
                  {isAr ? "العنوان بالعربية (مثال: محلل الأكواد البرمجية)" : "Title in Arabic (e.g. محلل الأكواد البرمجية) *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder="اكتب العنوان هنا..."
                  value={titleAr}
                  onChange={(e) => setTitleAr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500/30 text-right"
                />
              </div>

              {/* English Title */}
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5 uppercase">
                  {isAr ? "العنوان بالإنجليزية (مثال: Expert Code Reviewer)" : "Title in English (e.g. Expert Code Reviewer) *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter English Title..."
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500/30 text-left"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* AI Target Operator Selector */}
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5 uppercase">
                  {isAr ? "النموذج / النظام المستهدف" : "Target AI System / Provider"}
                </label>
                <select
                  value={targetProvider}
                  onChange={(e) => setTargetProvider(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500/30 font-sans"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="chatgpt">OpenAI ChatGPT</option>
                  <option value="openai">OpenAI API</option>
                  <option value="groq">Groq Console</option>
                  <option value="claude">Anthropic Claude</option>
                </select>
              </div>

              {/* Category Arabic */}
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5 uppercase">
                  {isAr ? "التصنيف بالعربية (مثال: كتابة محتوى)" : "Category in Arabic (e.g. كتابة محتوى)"}
                </label>
                <input
                  type="text"
                  placeholder="برمجيات، ترجمة إلخ..."
                  value={categoryAr}
                  onChange={(e) => setCategoryAr(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500/30 text-right"
                />
              </div>

              {/* Category English */}
              <div>
                <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 mb-1.5 uppercase">
                  {isAr ? "التصنيف بالإنجليزية" : "Category in English (e.g. Writing)"}
                </label>
                <input
                  type="text"
                  placeholder="Programming, Support etc..."
                  value={categoryEn}
                  onChange={(e) => setCategoryEn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500/30 text-left"
                />
              </div>
            </div>

            {/* Prompt Content (Dual Area: Arabic Input Translation to English Prompt) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="prompts_translation_grid">
              
              {/* Arabic Typing Input Workspace */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase">
                    {isAr ? "اكتب البرومبت باللغة العربية للترجمة الفورية 🇸🇦" : "Type prompt in Arabic for instant translation 🇸🇦"}
                  </label>
                  <button
                    type="button"
                    onClick={handleManualTranslate}
                    disabled={isTranslating}
                    className="px-2 py-0.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950 dark:hover:bg-indigo-900 border border-indigo-150 text-indigo-700 dark:text-indigo-400 rounded text-[10px] font-bold transition flex items-center gap-1 cursor-pointer select-none"
                    title={isAr ? "ترجمة يدوية فورية" : "Manual translate now"}
                  >
                    {isTranslating ? (
                      <RefreshCw className="h-2.5 w-2.5 animate-spin text-indigo-500" />
                    ) : (
                      <Sparkles className="h-2.5 w-2.5 text-indigo-500" />
                    )}
                    <span>{isAr ? "ترجم الآن ووفر توكنز ⚡" : "Translate now & save tokens ⚡"}</span>
                  </button>
                </div>
                
                <textarea
                  rows={4}
                  placeholder={isAr ? "اكتب باللغة العربية هنا، وسنقوم بترجمتها تلقائياً إلى الإنجليزية عند التوقف عن الكتابة بثانية للتوفير..." : "Write in Arabic here, we will translate it automatically 1.2s after you stop typing to conserve tokens..."}
                  value={arabicPromptText}
                  onChange={(e) => setArabicPromptText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-900 dark:text-white font-sans text-xs focus:ring-2 focus:ring-indigo-500/30 text-right"
                />
              </div>

              {/* English Output / Custom Edited Area */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-gray-500 dark:text-gray-400 uppercase flex items-center gap-1">
                    <span>{isAr ? "البرومبت النهائي بالإنجليزية (المعتمد للإرسال) 🇺🇸 *" : "Final Prompt in English (Approved for sending to LLM) 🇺🇸 *"}</span>
                  </label>
                  
                  {isTranslating ? (
                    <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-500 animate-pulse flex items-center gap-1">
                      <RefreshCw className="h-2.5 w-2.5 animate-spin" />
                      <span>{isAr ? "جاري الترجمة فوراً..." : "Translating..."}</span>
                    </span>
                  ) : arabicPromptText.trim() && promptText ? (
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-450 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-0.5 rounded flex items-center gap-1">
                      <Check className="h-2.5 w-2.5 text-emerald-500 animate-bounce" />
                      <span>{isAr ? "جاهز وبأعلى جودة" : "Ready & Optimized"}</span>
                    </span>
                  ) : (
                    <span className="text-[10px] text-gray-400 font-sans">
                      {isAr ? "الترجمة تظهر هنا تلقائياً" : "Translation renders here"}
                    </span>
                  )}
                </div>

                <textarea
                  required
                  rows={4}
                  placeholder="Act as a professional analyst... (English prompt text content)"
                  value={promptText}
                  onChange={(e) => setPromptText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-900 dark:text-white font-mono text-xs focus:ring-2 focus:ring-indigo-500/30 text-left placeholder:font-sans"
                />
              </div>
            </div>

            {/* Submit Action Block */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-gray-800/65">
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 text-xs font-sans font-semibold transition"
              >
                {isAr ? "إلغاء الأمر" : "Cancel"}
              </button>
              
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-sans text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm shadow-indigo-500/20"
              >
                <Save className="h-4 w-4" />
                <span>{editingId ? (isAr ? "تحديث البرومبت" : "Update Prompt") : (isAr ? "حفظ البرومبت الجديد" : "Register Prompt")}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* FILTER & POWER BAR */}
      <div 
        className="flex flex-col md:flex-row items-center justify-between gap-4 p-4.5 bg-white dark:bg-gray-900 border border-gray-150 dark:border-gray-800 rounded-2xl"
        id="prompts_filter_bar"
      >
        {/* Search */}
        <div className="relative w-full md:max-w-md shrink-0">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <Search className="h-4 w-4" />
          </div>
          <input
            type="text"
            placeholder={isAr ? "البحث في البرومبتات، التصنيفات، العناوين..." : "Search prompts, tags, or categories..."}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 text-xs rounded-xl border border-gray-250 dark:border-gray-850 bg-white dark:bg-gray-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        {/* Dynamic Provider Horizonal Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 scrollbar-none" id="prompt_engine_selectors">
          <span className="text-[10px] text-gray-400 dark:text-gray-500 uppercase font-sans font-bold flex items-center gap-1 shrink-0 px-1">
            <Filter className="h-3.5 w-3.5" />
            {isAr ? "الجهة:" : "Provider:"}
          </span>

          {providers.map((p) => {
            const isActive = selectedProvider === p.key;
            return (
              <button
                key={p.key}
                onClick={() => setSelectedProvider(p.key)}
                className={`px-3 py-1.5 rounded-xl border text-[11px] font-sans font-bold transition whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? "bg-indigo-600 border-indigo-700 text-white shadow-sm shadow-indigo-500/10"
                    : "bg-gray-50 dark:bg-gray-950 border-gray-200 dark:border-gray-850 text-gray-600 dark:text-gray-400 hover:border-indigo-400"
                }`}
              >
                {isAr ? p.labelAr : p.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* PROMPTS DIRECTORY GRID */}
      {filteredPrompts.length === 0 ? (
        <div className="p-12 text-center rounded-3xl border border-dashed border-gray-250 dark:border-gray-800 bg-white dark:bg-gray-900/60 font-sans space-y-3">
          <BookOpen className="h-8 w-8 text-gray-400 mx-auto animate-pulse" />
          <h4 className="font-bold text-gray-700 dark:text-gray-300 text-sm">
            {isAr ? "لم نعثر على أي برومبتات مطابقة" : "No prompt templates found"}
          </h4>
          <p className="text-xs text-gray-400 dark:text-gray-500 max-w-sm mx-auto leading-relaxed">
            {isAr 
              ? "جرّب تغيير فلاتر التصفية أو اكتب برومبت مخصص جديد بالأعلى وسجّله بنجاح!" 
              : "Adjust your keyword query, toggle your filter to 'All Systems', or create a custom model representation above."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="prompts_grid">
          {filteredPrompts.map((p) => {
            const isCopied = copiedId === p.id;
            
            // Set visual tags depending on model provider
            let providerBadgeClass = "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300";
            if (p.targetProvider === "gemini") providerBadgeClass = "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300";
            if (p.targetProvider === "chatgpt" || p.targetProvider === "openai") providerBadgeClass = "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300";
            if (p.targetProvider === "groq") providerBadgeClass = "bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300";
            if (p.targetProvider === "claude") providerBadgeClass = "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";

            return (
              <div 
                key={p.id}
                className="p-5 bg-white dark:bg-gray-900 rounded-3xl border border-gray-150 dark:border-gray-800 hover:shadow-md transition duration-200 flex flex-col justify-between gap-4"
                id={`prompt_card_${p.id}`}
              >
                {/* Top Section */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    {/* Meta Info */}
                    <div className="space-y-1">
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className={`text-[9px] font-sans font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${providerBadgeClass}`}>
                          {p.targetProvider}
                        </span>
                        
                        <span className="text-[9px] bg-gray-100 dark:bg-gray-850 text-gray-500 dark:text-gray-400 font-sans font-bold px-2 py-0.5 rounded-md">
                          {isAr ? p.categoryAr : p.categoryEn}
                        </span>
                      </div>

                      <h4 className="text-sm font-sans font-bold text-gray-950 dark:text-white pt-1">
                        {isAr ? p.titleAr : p.titleEn}
                      </h4>
                      {isAr ? (
                        <p className="text-[10px] text-gray-400 font-medium font-sans">
                          English: "{p.titleEn}"
                        </p>
                      ) : (
                        <p className="text-[10px] text-gray-400 font-medium font-sans leading-none">
                          عربي: "{p.titleAr}"
                        </p>
                      )}
                    </div>

                    {/* Quick Access Actions */}
                    <div className="flex gap-1 shrink-0 items-center">
                      <button
                        onClick={() => handleEditClick(p)}
                        className="p-2 rounded-xl text-gray-400 hover:text-indigo-600 dark:text-gray-500 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-gray-850 transition cursor-pointer"
                        title={isAr ? "تعديل هذا البرومبت" : "Edit prompt details"}
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>

                      {confirmDeleteId === p.id ? (
                        <div className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl px-1.5 py-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteConfirm(p.id)}
                            className="p-1 text-rose-600 hover:text-rose-700 font-bold text-[10px] cursor-pointer"
                            title={isAr ? "تأكيد الحذف" : "Confirm delete"}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="p-1 text-gray-500 hover:text-gray-700 text-[10px] cursor-pointer"
                            title={isAr ? "إلغاء" : "Cancel"}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="p-2 rounded-xl text-gray-400 hover:text-red-500 dark:text-gray-500 dark:hover:text-red-400 hover:bg-gray-50 dark:hover:bg-gray-850 transition cursor-pointer"
                          title={isAr ? "حذف نهائياً" : "Remove template"}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Body Text Sandbox */}
                  <div className="relative group/prompt">
                    <pre className="p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-950 text-[11px] font-mono whitespace-pre-wrap text-gray-700 dark:text-gray-300 border border-gray-100 dark:border-gray-850 select-all max-h-36 overflow-y-auto leading-relaxed text-left">
                      {p.promptText}
                    </pre>
                  </div>
                </div>

                {/* Bottom Trigger Action Buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-gray-50 dark:border-gray-850">
                  <button
                    onClick={() => handleCopyPrompt(p)}
                    className={`flex-1 py-2 rounded-xl text-xs font-sans font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      isCopied 
                        ? "bg-emerald-500 text-white shadow-sm" 
                        : "bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400"
                    }`}
                  >
                    {isCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{isCopied ? (isAr ? "تم النسخ!" : "Copied!") : (isAr ? "نسخ النص الإنجليزي" : "Copy English Prompt")}</span>
                  </button>

                  <a
                    href={
                      p.targetProvider === "gemini" ? "https://gemini.google.com" :
                      p.targetProvider === "chatgpt" ? "https://chatgpt.com" :
                      p.targetProvider === "groq" ? "https://console.groq.com" : "https://chatgpt.com"
                    }
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => handleCopyPrompt(p)}
                    className="p-2 px-3.5 rounded-xl border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850 transition text-xs font-sans font-bold flex items-center gap-1 cursor-pointer shrink-0"
                    title={isAr ? "نسخ وفتح النموذج فوراً" : "Copy & open model tab"}
                  >
                    <span>{isAr ? "فتح" : "Open"}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
