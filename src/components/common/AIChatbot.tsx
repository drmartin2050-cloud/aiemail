/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { Bookmark, EmailContact, ChatMessage, PriorityType, ApiToken } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { AIService } from "../../services/api";
import { LOCAL_BUILTIN_MODEL_ID } from "../../services/localAiEngine";
import {
  Sparkles,
  MessageSquare,
  X,
  Send,
  Trash2,
  Loader2,
  Info,
  KeyRound,
  Cpu,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff
} from "lucide-react";

interface AIChatbotProps {
  bookmarks: Bookmark[];
  emails: EmailContact[];
  refreshAll: () => Promise<void>;
  mergeDuplicates: () => Promise<{ mergedBookmarks: number; mergedEmails: number }>;
  onSaveBookmark?: (b: any) => Promise<any>;
  onSaveEmail?: (e: any) => Promise<any>;
  onSaveToken?: (t: Partial<ApiToken>) => Promise<any>;
  onScanAndDeleteBroken?: (permanent?: boolean) => Promise<{ scanned: number; deleted: number }>;
  auditAllSavedWebsites?: () => Promise<number>;
}

interface ExtendedChatMessage extends ChatMessage {
  isError?: boolean;
  retryPrompt?: string;
}

export function AIChatbot({
  bookmarks,
  emails,
  refreshAll,
  mergeDuplicates,
  onSaveBookmark,
  onSaveEmail,
  onSaveToken,
  onScanAndDeleteBroken,
  auditAllSavedWebsites
}: AIChatbotProps) {
  const { t, language } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [showAiConfig, setShowAiConfig] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const saved = localStorage.getItem("sm_preferred_ai_model");
    if (!saved || saved === "groq-70b") return "auto";
    if (saved === "gemini-concise") return "gpt-oss-20b";
    return saved;
  });
  const [lastModelUsed, setLastModelUsed] = useState<string | null>(null);
  const [messages, setMessages] = useState<ExtendedChatMessage[]>([]);
  const [inputMsg, setInputMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Inline AI Key & Health state
  const [inlineGroqKey, setInlineGroqKey] = useState<string>(() => AIService.getSavedInlineGroqKey());
  const [showKeyText, setShowKeyText] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [keyStatusMsg, setKeyStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [aiHealth, setAiHealth] = useState<{
    backendAvailable: boolean;
    groqConfigured: boolean;
    serverEnvConfigured: boolean;
    hasClientKey: boolean;
  } | null>(null);

  const chatScrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (chatScrollerRef.current) {
      chatScrollerRef.current.scrollTop = chatScrollerRef.current.scrollHeight;
    }
  }, [messages, isOpen, showAiConfig]);

  useEffect(() => {
    if (isOpen) {
      AIService.checkServerAiHealth().then(setAiHealth).catch(() => {});
    }
  }, [isOpen, showAiConfig]);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      setMessages([
        {
          id: "welcome",
          role: "assistant",
          content: t("aiWelcome"),
          createdAt: new Date().toISOString()
        }
      ]);
    }
  }, [isOpen, messages.length, t]);

  const executeAssistantAction = async (reply: {
    text: string;
    action?: string;
    payload?: any;
    modelUsed?: string;
  }) => {
    if (reply.action === "merge-duplicates") {
      setLoading(true);
      const results = await mergeDuplicates();
      const actionDoneMessage: ExtendedChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content:
          language === "ar"
            ? `✅ اكتمل دمج مصفوفات البيانات المكررة بنجاح!\n- المواقع المدمجة: دمج **${results.mergedBookmarks}** رابط.\n- الاتصالات المكررة: دمج **${results.mergedEmails}** بريد إلكتروني.`
            : `✅ Duplicate merging completed successfully!\n- Bookmarks Consolidated: **${results.mergedBookmarks}** duplicate links removed.\n- Email Contacts Cleaned: **${results.mergedEmails}** contacts merged.`,
        createdAt: new Date().toISOString()
      };
      setMessages((prev) => [...prev, actionDoneMessage]);
    } else if (reply.action === "save-bookmark" && reply.payload && onSaveBookmark) {
      setLoading(true);
      let hostname = "example.com";
      try {
        hostname = new URL(reply.payload.url).hostname;
      } catch {
        hostname = "example.com";
      }
      const faviconUrl = `https://www.google.com/s2/favicons?domain=${hostname}&sz=128`;
      await onSaveBookmark({
        ...reply.payload,
        faviconUrl,
        isBroken: false,
        favorite: false,
        createdAt: new Date().toISOString()
      });
      await refreshAll();
      const actionDoneMessage: ExtendedChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content:
          language === "ar"
            ? `✅ تم بنجاح حفظ موقع الويب بالذكاء الاصطناعي!\n- الاسم: **${reply.payload.title}**\n- الرابط: ${reply.payload.url}\n- التصنيف: **${reply.payload.category || "OTHER"}**`
            : `✅ Bookmark successfully saved via AI!\n- Title: **${reply.payload.title}**\n- Link: ${reply.payload.url}\n- Category: **${reply.payload.category || "OTHER"}**`,
        createdAt: new Date().toISOString()
      };
      setMessages((prev) => [...prev, actionDoneMessage]);
    } else if (reply.action === "save-email" && reply.payload && onSaveEmail) {
      setLoading(true);
      await onSaveEmail({
        ...reply.payload,
        priority: PriorityType.MEDIUM,
        createdAt: new Date().toISOString()
      });
      await refreshAll();
      const actionDoneMessage: ExtendedChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content:
          language === "ar"
            ? `✅ تم بنجاح حفظ جهة الاتصال بالذكاء الاصطناعي!\n- الاسم: **${reply.payload.name || reply.payload.email}**\n- البريد الإلكتروني: ${reply.payload.email}\n- الشركة: **${reply.payload.company || "غير محددة"}**`
            : `✅ Email contact successfully indexed via AI!\n- Name: **${reply.payload.name || reply.payload.email}**\n- Email: ${reply.payload.email}\n- Company: **${reply.payload.company || "Unspecified"}**`,
        createdAt: new Date().toISOString()
      };
      setMessages((prev) => [...prev, actionDoneMessage]);
    } else if (reply.action === "delete-broken-links" && onScanAndDeleteBroken) {
      setLoading(true);
      const permanent = Boolean(reply.payload?.permanent);
      const result = await onScanAndDeleteBroken(permanent);
      const actionDoneMessage: ExtendedChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content:
          result.deleted > 0
            ? language === "ar"
              ? `✅ تم فحص **${result.scanned}** رابط وحذف **${result.deleted}** من الروابط المكسورة ${permanent ? "نهائياً" : "ونقلها إلى سلة المهملات"}.`
              : `✅ Scanned **${result.scanned}** bookmarks and deleted **${result.deleted}** broken links ${permanent ? "permanently" : "(moved to Trash)"}.`
            : language === "ar"
            ? `✅ تم فحص **${result.scanned}** رابط — جميع روابطك تعمل بشكل سليم ولا توجد روابط مكسورة.`
            : `✅ Scanned **${result.scanned}** bookmarks — all links are reachable with 0 broken links.`,
        createdAt: new Date().toISOString()
      };
      setMessages((prev) => [...prev, actionDoneMessage]);
    } else if (reply.action === "audit-links" && auditAllSavedWebsites) {
      setLoading(true);
      const brokenCount = await auditAllSavedWebsites();
      const actionDoneMessage: ExtendedChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content:
          brokenCount > 0
            ? language === "ar"
              ? `⚠️ اكتمل الفحص الحقيقي: تم رصد **${brokenCount}** رابط مكسور أو لا يستجيب. يمكنك قول "امسح الروابط المكسورة" لحذفها فوراً.`
              : `⚠️ Live audit completed: Found **${brokenCount}** unreachable links. You can ask me to delete broken links anytime.`
            : language === "ar"
            ? `✅ اكتمل الفحص الحقيقي: جميع الروابط المحفوظة سليمة (0 رابط مكسور).`
            : `✅ Live audit completed: All saved links are healthy (0 broken).`,
        createdAt: new Date().toISOString()
      };
      setMessages((prev) => [...prev, actionDoneMessage]);
    }
  };

  const sendPromptWithModel = async (promptText: string, modelOverride?: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    const effectiveModel = modelOverride || selectedModel;
    setLoading(true);

    const userMessage: ExtendedChatMessage = {
      id: Math.random().toString(36).substring(3),
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString()
    };

    const currentMessages = [...messages, userMessage];
    setMessages(currentMessages);

    try {
      const apiMessages = currentMessages.map((m) => ({
        role: m.role,
        content: m.content
      }));

      const reply = await AIService.sendChatMessage(apiMessages, bookmarks, emails, language, effectiveModel);
      if (reply.modelUsed) {
        setLastModelUsed(reply.modelUsed);
      }

      const assistantMessage: ExtendedChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content: reply.text,
        createdAt: new Date().toISOString()
      };

      setMessages((prev) => [...prev, assistantMessage]);
      await executeAssistantAction(reply);
    } catch (err: any) {
      const errMessage: ExtendedChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content: err?.message ? `${t("aiError")}\n(${err.message})` : t("aiError"),
        createdAt: new Date().toISOString(),
        isError: true,
        retryPrompt: trimmed
      };
      setMessages((prev) => [...prev, errMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputMsg.trim();
    if (!trimmed || loading) return;
    setInputMsg("");
    await sendPromptWithModel(trimmed);
  };

  const handleSaveAndTestInlineKey = async () => {
    const trimmed = inlineGroqKey.trim();
    if (!trimmed) {
      AIService.saveInlineGroqKey("");
      setKeyStatusMsg({
        ok: true,
        text: language === "ar" ? "تم مسح مفتاح Groq الداخلي." : "Cleared in-app Groq key."
      });
      const health = await AIService.checkServerAiHealth();
      setAiHealth(health);
      return;
    }

    setTestingKey(true);
    setKeyStatusMsg(null);
    try {
      const check = await AIService.verifyApiToken({ provider: "groq", tokenValue: trimmed });
      if (check.valid) {
        AIService.saveInlineGroqKey(trimmed);
        if (onSaveToken) {
          await onSaveToken({
            name: "Groq In-App Key",
            provider: "groq",
            tokenValue: trimmed,
            baseUrl: "https://api.groq.com/openai/v1",
            model: "openai/gpt-oss-120b",
            environment: "production",
            isActive: true,
            verifiedStatus: "valid",
            verifiedDetail: check.detail,
            lastVerifiedAt: new Date().toISOString()
          });
        }
        if (selectedModel === LOCAL_BUILTIN_MODEL_ID) {
          setSelectedModel("auto");
          localStorage.setItem("sm_preferred_ai_model", "auto");
        }
        setKeyStatusMsg({
          ok: true,
          text:
            language === "ar"
              ? `✅ المفتاح شغال وتم حفظه داخل البرنامج (${check.detail})`
              : `✅ Key verified & saved in-app (${check.detail})`
        });
        const health = await AIService.checkServerAiHealth();
        setAiHealth(health);
      } else {
        setKeyStatusMsg({
          ok: false,
          text:
            language === "ar"
              ? `❌ المفتاح غير صالح: ${check.detail}`
              : `❌ Invalid key: ${check.detail}`
        });
      }
    } catch (err: any) {
      setKeyStatusMsg({
        ok: false,
        text: err?.message || (language === "ar" ? "تعذر التحقق من المفتاح." : "Key verification failed.")
      });
    } finally {
      setTestingKey(false);
    }
  };

  const activateLocalBuiltinEngine = async (retryPrompt?: string) => {
    setSelectedModel(LOCAL_BUILTIN_MODEL_ID);
    setLastModelUsed(LOCAL_BUILTIN_MODEL_ID);
    localStorage.setItem("sm_preferred_ai_model", LOCAL_BUILTIN_MODEL_ID);
    setShowAiConfig(false);
    if (retryPrompt) {
      await sendPromptWithModel(retryPrompt, LOCAL_BUILTIN_MODEL_ID);
    }
  };

  const handleQuickExample = () => {
    setInputMsg(t("aiExample"));
  };

  const clearChat = () => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content: t("aiWelcome"),
        createdAt: new Date().toISOString()
      }
    ]);
  };

  const resolvedModelBadge =
    lastModelUsed === LOCAL_BUILTIN_MODEL_ID || selectedModel === LOCAL_BUILTIN_MODEL_ID
      ? language === "ar"
        ? "المحرك الذكي الداخلي (بدون مفتاح)"
        : "Built-in Local Engine (No Key)"
      : lastModelUsed ||
        (selectedModel === "gpt-oss-20b"
          ? "openai/gpt-oss-20b"
          : selectedModel === "gpt-oss-120b"
          ? "openai/gpt-oss-120b"
          : selectedModel === "qwen3"
          ? "qwen/qwen3.8-27b"
          : selectedModel === "allam-2-7b"
          ? "allam-2-7b"
          : "Auto Free (gpt-oss-120b)");

  return (
    <div id="ai_chatbot_floating_mount" className="fixed bottom-6 right-6 z-50 flex flex-col items-end rtl:right-auto rtl:left-6">
      {isOpen && (
        <div
          id="ai_chat_window"
          className="bg-white dark:bg-gray-900 border border-gray-205 dark:border-gray-800 rounded-3xl shadow-xl w-85 h-120 mb-4 flex flex-col justify-between overflow-hidden sm:w-96"
        >
          {/* Panel Header */}
          <div className="bg-indigo-600 px-4 py-3.5 text-white flex items-center justify-between" id="ai_chat_header">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="h-5 w-5 text-indigo-200 fill-indigo-200/20 animate-pulse shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm font-sans font-extrabold select-none truncate">{t("aiChatTitle")}</h3>
                <span className="text-[10px] font-semibold text-indigo-200 flex items-center gap-1 select-none truncate">
                  {resolvedModelBadge}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                id="btn_toggle_ai_inapp_config"
                type="button"
                onClick={() => setShowAiConfig((v) => !v)}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  showAiConfig ? "bg-white text-indigo-700" : "hover:bg-white/10 text-white/90 hover:text-white"
                }`}
                title={language === "ar" ? "تشغيل الذكاء من داخل البرنامج / مفتاح Groq" : "In-App AI & Key Settings"}
              >
                <KeyRound className="h-4 w-4" />
              </button>
              <button
                id="btn_clear_chat_history"
                type="button"
                onClick={clearChat}
                className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition cursor-pointer"
                title={language === "ar" ? "إعادة ضبط المحادثة" : "Reset chat"}
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                id="btn_close_ai_dialog"
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-white/10 text-white/85 hover:text-white rounded-lg transition cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>

          {/* Subheader Model Toggle Selector */}
          <div
            className="bg-slate-50 dark:bg-gray-850 px-4 py-2 border-b border-gray-150 dark:border-gray-800/80 flex items-center justify-between gap-2 text-xs"
            style={{ direction: language === "ar" ? "rtl" : "ltr" }}
          >
            <span className="text-gray-500 font-sans font-bold text-[10px] shrink-0">
              {language === "ar" ? "⚡ المحرك:" : "⚡ Engine:"}
            </span>
            <select
              id="ai_model_select"
              value={selectedModel}
              onChange={(e) => {
                const choice = e.target.value;
                setSelectedModel(choice);
                setLastModelUsed(null);
                localStorage.setItem("sm_preferred_ai_model", choice);
              }}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-[10px] font-sans font-bold rounded-lg px-2 py-1 text-gray-800 dark:text-gray-200 focus:outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500 max-w-[225px]"
            >
              <option value="auto">{language === "ar" ? "تلقائي ذكي (Groq المجاني)" : "Auto Best Free (Groq)"}</option>
              <option value={LOCAL_BUILTIN_MODEL_ID}>
                {language === "ar" ? "🏠 المحرك الذكي الداخلي (بدون مفتاح / أوفلاين)" : "🏠 Built-in Local Engine (Zero-Key)"}
              </option>
              <option value="gpt-oss-120b">{language === "ar" ? "GPT-OSS 120B (مجاني - الأقوى)" : "GPT-OSS 120B (Free Flagship)"}</option>
              <option value="gpt-oss-20b">{language === "ar" ? "GPT-OSS 20B (مجاني - فائق السرعة)" : "GPT-OSS 20B (Free Ultra-Fast)"}</option>
              <option value="qwen3">{language === "ar" ? "Qwen 3.8 27B (مجاني - متعدد المهام)" : "Qwen 3.8 27B (Free Versatile)"}</option>
              <option value="allam-2-7b">{language === "ar" ? "ALLaM 2 7B (مجاني - داعم للعربية)" : "ALLaM 2 7B (Free Arabic-Tuned)"}</option>
            </select>
          </div>

          {/* Collapsible In-App AI Key & Local Engine Config Panel */}
          {showAiConfig && (
            <div
              id="ai_inapp_config_panel"
              className="bg-indigo-50/80 dark:bg-gray-800/90 border-b border-indigo-200/70 dark:border-gray-700 px-4 py-3 space-y-2.5 text-xs"
              style={{ direction: language === "ar" ? "rtl" : "ltr" }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-indigo-900 dark:text-indigo-200 text-[11px] flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                  {language === "ar" ? "تشغيل الذكاء الاصطناعي من داخل البرنامج" : "Run AI Inside App"}
                </span>
                {aiHealth && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      aiHealth.groqConfigured
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    {aiHealth.serverEnvConfigured
                      ? language === "ar"
                        ? "سيرفر متصل"
                        : "Server Ready"
                      : aiHealth.hasClientKey
                      ? language === "ar"
                        ? "مفتاح داخلي نشط"
                        : "In-App Key Active"
                      : language === "ar"
                      ? "بلا مفتاح Groq"
                      : "No Groq Key"}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    id="input_inapp_groq_key"
                    type={showKeyText ? "text" : "password"}
                    value={inlineGroqKey}
                    onChange={(e) => setInlineGroqKey(e.target.value)}
                    placeholder="gsk_... (مفتاح Groq المجاني)"
                    dir="ltr"
                    className="w-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1.5 pr-7 text-[11px] font-mono text-gray-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKeyText((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showKeyText ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <button
                  id="btn_save_test_inapp_groq_key"
                  type="button"
                  disabled={testingKey}
                  onClick={handleSaveAndTestInlineKey}
                  className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  {testingKey
                    ? "..."
                    : inlineGroqKey.trim()
                    ? language === "ar"
                      ? "اختبار وحفظ"
                      : "Verify & Save"
                    : language === "ar"
                    ? "مسح"
                    : "Clear"}
                </button>
              </div>

              {keyStatusMsg && (
                <p
                  className={`text-[10px] font-semibold flex items-center gap-1 ${
                    keyStatusMsg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {keyStatusMsg.ok ? <CheckCircle2 className="h-3 w-3 shrink-0" /> : <AlertCircle className="h-3 w-3 shrink-0" />}
                  <span>{keyStatusMsg.text}</span>
                </p>
              )}

              <button
                id="btn_switch_to_local_builtin"
                type="button"
                onClick={() => activateLocalBuiltinEngine()}
                className="w-full py-1.5 px-2.5 rounded-lg bg-white dark:bg-gray-900 border border-indigo-200 dark:border-gray-700 hover:bg-indigo-100/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition"
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>
                  {language === "ar"
                    ? "تشغيل المحرك الذكي الداخلي الآن (يعمل بلا مفتاح أوفلاين)"
                    : "Activate Built-in Local AI (Works Without Key)"}
                </span>
              </button>
            </div>
          )}

          {/* Conversation Core Scroller Body */}
          <div
            id="ai_chat_stream_scroller"
            ref={chatScrollerRef}
            className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-gray-50/50 dark:bg-gray-950/20"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2.5 max-w-[88%] ${m.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                {m.role !== "user" && (
                  <div className="h-8 w-8 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 rounded-xl flex items-center justify-center shrink-0 border border-indigo-150/40">
                    <Sparkles className="h-4 w-4 fill-indigo-500/10" />
                  </div>
                )}

                <div className="space-y-1.5">
                  <div
                    className={`rounded-2xl px-4 py-2 text-xs font-sans whitespace-pre-wrap leading-relaxed shadow-sm break-words ${
                      m.role === "user"
                        ? "bg-indigo-600 text-white border border-indigo-75"
                        : "bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 border border-gray-150/45 dark:border-gray-800"
                    }`}
                  >
                    {m.content}
                  </div>

                  {m.isError && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => activateLocalBuiltinEngine(m.retryPrompt)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shadow-sm"
                      >
                        <Cpu className="h-3 w-3" />
                        <span>
                          {language === "ar" ? "تشغيل بالمحرك الداخلي الآن" : "Run with Local Engine"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAiConfig(true)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shadow-sm"
                      >
                        <KeyRound className="h-3 w-3" />
                        <span>{language === "ar" ? "إدخال مفتاح Groq هنا" : "Enter Groq Key"}</span>
                      </button>
                    </div>
                  )}

                  <span className="text-[9px] text-gray-400 block px-1 text-right font-mono">
                    {new Date(m.createdAt).toLocaleTimeString(language === "ar" ? "ar-EG" : "en-US", {
                      hour: "numeric",
                      minute: "2-digit"
                    })}
                  </span>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-2.5 max-w-[85%] mr-auto items-center" id="ai_thinking_state">
                <div className="h-8 w-8 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 rounded-xl flex items-center justify-center shrink-0 border border-indigo-150/40 animate-spin">
                  <Loader2 className="h-4 w-4" />
                </div>
                <span className="text-[10px] text-gray-400 font-sans italic">
                  {selectedModel === LOCAL_BUILTIN_MODEL_ID
                    ? language === "ar"
                      ? "جاري التنفيذ عبر المحرك الداخلي..."
                      : "Running via Built-in Local AI..."
                    : language === "ar"
                    ? "جاري التفكير والمعالجة عبر Groq..."
                    : "Thinking via Groq AI..."}
                </span>
              </div>
            )}
          </div>

          {/* Quick Suggested Queries banner */}
          {messages.length === 1 && (
            <div className="px-5 pb-2 bg-gray-50/50 dark:bg-transparent" id="suggested_chat_bubbles">
              <button
                id="btn_run_ai_example_query"
                onClick={handleQuickExample}
                className="w-full text-left font-sans bg-white dark:bg-gray-850 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950 border border-gray-150/60 dark:border-gray-800 rounded-xl px-3.5 py-2.5 text-[11px] text-gray-500 font-medium transition cursor-pointer flex items-center gap-1.5 leading-snug"
              >
                <Info className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">{t("aiExample")}</span>
              </button>
            </div>
          )}

          {/* Input Panel footer form */}
          <form
            id="ai_chat_prompt_form"
            onSubmit={handleSendMessage}
            className="border-t border-gray-100 dark:border-gray-800 px-4 py-3 flex items-center gap-2 bg-white dark:bg-gray-900"
          >
            <input
              type="text"
              id="ai_chat_prompt_input"
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              placeholder={t("askAi")}
              disabled={loading}
              className="flex-1 bg-gray-50 dark:bg-gray-850 border border-gray-150 dark:border-gray-800 text-xs px-3.5 py-2.5 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 font-sans leading-normal disabled:opacity-50"
            />
            <button
              type="submit"
              id="ai_chat_send_button"
              disabled={!inputMsg.trim() || loading}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl p-2.5 cursor-pointer transition transform hover:scale-102 active:scale-98 shrink-0 flex items-center justify-center shadow"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Primary Float Launcher Toggle Button Bubble */}
      <button
        id="ai_chatbot_main_toggle"
        onClick={() => setIsOpen(!isOpen)}
        className="h-14 w-14 bg-indigo-600 hover:bg-indigo-700 hover:scale-105 active:scale-95 text-white rounded-full flex items-center justify-center shadow-lg transition-transform cursor-pointer shadow-indigo-600/25 relative group"
        title={language === "ar" ? "اسأل المساعد الذكي" : "Ask Smart AI"}
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <div className="relative">
            <MessageSquare className="h-6 w-6" />
            <Sparkles className="h-3 w-3 text-amber-250 fill-amber-250 absolute -top-1.5 -right-1.5 animate-bounce" />
          </div>
        )}
      </button>
    </div>
  );
}
