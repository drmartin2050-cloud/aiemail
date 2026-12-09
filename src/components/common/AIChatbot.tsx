/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { Bookmark, EmailContact, Folder, Tag, AIPrompt, ChatMessage, PriorityType, ApiToken } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { AIService } from "../../services/api";
import { normalizeHttpUrl, buildFaviconForUrl, deriveReadableTitleFromUrl } from "../../services/db";
import { LOCAL_BUILTIN_MODEL_ID, normalizeArabicAndText } from "../../services/localAiEngine";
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
  folders?: Folder[];
  tags?: Tag[];
  prompts?: AIPrompt[];
  tokens?: ApiToken[];
  refreshAll: () => Promise<void>;
  mergeDuplicates: () => Promise<{ mergedBookmarks: number; mergedEmails: number }>;
  onSaveBookmark?: (b: any) => Promise<any>;
  onDeleteBookmark?: (id: string, permanent?: boolean) => Promise<void>;
  onSaveEmail?: (e: any) => Promise<any>;
  onDeleteEmail?: (id: string) => Promise<void>;
  onSaveFolder?: (f: any) => Promise<any>;
  onSaveTag?: (t: any) => Promise<any>;
  onSavePrompt?: (p: any) => Promise<any>;
  onSaveToken?: (t: Partial<ApiToken>) => Promise<any>;
  onMoveToFolder?: (itemId: string, itemType: "bookmark" | "email", folderId: string | null) => Promise<void> | void;
  onSearchApply?: (bookmarkIds: string[] | null, emailIds: string[] | null, query: string, navigateTo?: string) => void;
  onNavigate?: (section: string) => void;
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
  folders = [],
  tags = [],
  prompts = [],
  tokens = [],
  refreshAll,
  mergeDuplicates,
  onSaveBookmark,
  onDeleteBookmark,
  onSaveEmail,
  onDeleteEmail,
  onSaveFolder,
  onSaveTag,
  onSavePrompt,
  onSaveToken,
  onMoveToFolder,
  onSearchApply,
  onNavigate,
  onScanAndDeleteBroken,
  auditAllSavedWebsites
}: AIChatbotProps) {
  const { t, language } = useLanguage();
  const isAr = language === "ar";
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

  const appendNote = (content: string) => {
    setMessages((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content,
        createdAt: new Date().toISOString()
      }
    ]);
  };

  const executeAssistantAction = async (reply: {
    text: string;
    action?: string;
    payload?: any;
    modelUsed?: string;
  }) => {
    const act = reply.action || "none";
    const p = reply.payload;

    if (act === "merge-duplicates") {
      const results = await mergeDuplicates();
      appendNote(
        isAr
          ? `✅ اكتمل دمج التكرارات: تم دمج **${results.mergedBookmarks}** رابط و **${results.mergedEmails}** بريد إلكتروني.`
          : `✅ Duplicate merging complete: **${results.mergedBookmarks}** bookmarks and **${results.mergedEmails}** emails consolidated.`
      );
    } else if (act === "save-bookmark" && p && onSaveBookmark) {
      const urlNorm = normalizeHttpUrl(p.url || "");
      if (!urlNorm) return;
      const targetFolder = p.folderName
        ? folders.find((f) => normalizeArabicAndText(f.name) === normalizeArabicAndText(String(p.folderName)))
        : p.folderId
        ? folders.find((f) => f.id === p.folderId)
        : undefined;
      const titleStr = (p.title || "").trim() || deriveReadableTitleFromUrl(urlNorm);
      await onSaveBookmark({
        ...p,
        url: urlNorm,
        title: titleStr,
        faviconUrl: buildFaviconForUrl(urlNorm),
        folderId: targetFolder?.id || undefined,
        isBroken: false,
        favorite: Boolean(p.favorite)
      });
      await refreshAll();
      appendNote(
        isAr
          ? `✅ تم حفظ الموقع **${titleStr}** (${urlNorm})${targetFolder ? ` داخل مجلد "${targetFolder.name}"` : ""}.`
          : `✅ Saved website **${titleStr}** (${urlNorm}).`
      );
    } else if (act === "save-email" && p && onSaveEmail) {
      await onSaveEmail({
        ...p,
        priority: p.priority || PriorityType.MEDIUM
      });
      await refreshAll();
      appendNote(
        isAr
          ? `✅ تم حفظ البريد الإلكتروني **${p.email}** في دليل جهات الاتصال.`
          : `✅ Saved email contact **${p.email}**.`
      );
    } else if (act === "save-token" && p && onSaveToken) {
      await onSaveToken({
        name: p.name || `${String(p.provider || "custom").toUpperCase()} Key`,
        provider: p.provider || "custom",
        tokenValue: p.tokenValue || "",
        baseUrl: p.baseUrl,
        model: p.model,
        environment: p.environment || "production",
        isActive: p.isActive ?? true
      });
      await refreshAll();
      appendNote(
        isAr
          ? `🔑 تم حفظ التوكين **${p.name || p.provider}** في خزنة المفاتيح.`
          : `🔑 Saved token **${p.name || p.provider}** to Vault.`
      );
    } else if (act === "create-folder" && p && onSaveFolder) {
      const fType = p.type === "bookmark" || p.type === "email" || p.type === "all" ? p.type : "all";
      await onSaveFolder({
        name: String(p.name || (isAr ? "مجلد جديد" : "New Folder")).trim(),
        parentId: null,
        type: fType
      });
      await refreshAll();
      appendNote(
        isAr
          ? `📁 تم إنشاء مجلد **${p.name}** بنجاح (التصنيف: ${fType === "bookmark" ? "مواقع" : fType === "email" ? "إيميلات" : "الكل"}).`
          : `📁 Created folder **${p.name}** (${fType}).`
      );
    } else if (act === "create-tag" && p && onSaveTag) {
      await onSaveTag({
        name: String(p.name || "tag").replace(/^#/, "").trim(),
        color: p.color || "#6366f1"
      });
      await refreshAll();
      appendNote(
        isAr ? `🏷️ تم إنشاء الوسم **#${p.name}** بنجاح.` : `🏷️ Created tag **#${p.name}**.`
      );
    } else if (act === "save-prompt" && p && onSavePrompt) {
      await onSavePrompt({
        titleAr: p.titleAr || p.titleEn || "برومبت مخصص",
        titleEn: p.titleEn || p.titleAr || "Custom Prompt",
        promptText: p.promptText || "",
        targetProvider: p.targetProvider || "groq",
        categoryAr: p.categoryAr || "عام",
        categoryEn: p.categoryEn || "General"
      });
      await refreshAll();
      appendNote(
        isAr ? `✨ تم حفظ البرومبت **${p.titleAr || p.titleEn}** في بنك البرومبتات.` : `✨ Saved prompt **${p.titleEn || p.titleAr}**.`
      );
    } else if (act === "delete-bookmark" && p && onDeleteBookmark) {
      const target = bookmarks.find(
        (b) =>
          (p.id && b.id === p.id) ||
          (p.url && normalizeHttpUrl(b.url).toLowerCase() === normalizeHttpUrl(String(p.url)).toLowerCase()) ||
          (p.title && normalizeArabicAndText(b.title).includes(normalizeArabicAndText(String(p.title))))
      );
      if (target) {
        await onDeleteBookmark(target.id, Boolean(p.permanent));
        appendNote(
          isAr
            ? `🗑️ تم حذف الموقع **${target.title}**${p.permanent ? " نهائياً" : " (نُقل للمهملات)"}.`
            : `🗑️ Deleted bookmark **${target.title}**.`
        );
      } else {
        appendNote(isAr ? "لم أجد موقعاً مطابقاً للحذف." : "Could not find matching bookmark to delete.");
      }
    } else if (act === "delete-email" && p && onDeleteEmail) {
      const target = emails.find(
        (e) =>
          (p.id && e.id === p.id) ||
          (p.email && e.email.toLowerCase() === String(p.email).trim().toLowerCase())
      );
      if (target) {
        await onDeleteEmail(target.id);
        appendNote(
          isAr ? `🗑️ تم حذف البريد **${target.email}** (نُقل للمهملات).` : `🗑️ Deleted email **${target.email}**.`
        );
      } else {
        appendNote(isAr ? "لم أجد جهة اتصال مطابقة للحذف." : "Could not find matching email.");
      }
    } else if (act === "move-to-folder" && p && onMoveToFolder) {
      const targetFolder = folders.find(
        (f) =>
          (p.folderId && f.id === p.folderId) ||
          (p.folderName && normalizeArabicAndText(f.name) === normalizeArabicAndText(String(p.folderName)))
      );
      if (!targetFolder) {
        appendNote(isAr ? "المجلد المطلوب غير موجود." : "Target folder not found.");
        return;
      }
      const q = normalizeArabicAndText(String(p.query || ""));
      if (p.itemType === "email") {
        const em = emails.find((x) => x.id === p.itemId || (q && normalizeArabicAndText(`${x.email} ${x.name || ""}`).includes(q)));
        if (em) {
          await onMoveToFolder(em.id, "email", targetFolder.id);
          appendNote(isAr ? `📁 تم نقل **${em.email}** إلى "${targetFolder.name}".` : `📁 Moved **${em.email}** to "${targetFolder.name}".`);
        }
      } else {
        const bm = bookmarks.find((x) => x.id === p.itemId || (q && normalizeArabicAndText(`${x.title} ${x.url}`).includes(q)));
        if (bm) {
          await onMoveToFolder(bm.id, "bookmark", targetFolder.id);
          appendNote(isAr ? `📁 تم نقل **${bm.title}** إلى "${targetFolder.name}".` : `📁 Moved **${bm.title}** to "${targetFolder.name}".`);
        }
      }
    } else if (act === "search-workspace" && p && onSearchApply) {
      const bIds = Array.isArray(p.bookmarkIds) ? p.bookmarkIds : null;
      const eIds = Array.isArray(p.emailIds) ? p.emailIds : null;
      onSearchApply(bIds, eIds, String(p.query || ""), p.navigateTo);
    } else if (act === "navigate" && p?.section && onNavigate) {
      onNavigate(String(p.section));
    } else if (act === "delete-broken-links" && onScanAndDeleteBroken) {
      const permanent = Boolean(p?.permanent);
      const result = await onScanAndDeleteBroken(permanent);
      appendNote(
        result.deleted > 0
          ? isAr
            ? `✅ تم فحص **${result.scanned}** رابط وحذف **${result.deleted}** من الروابط المكسورة ${permanent ? "نهائياً" : "ونقلها للمهملات"}.`
            : `✅ Scanned **${result.scanned}** links and deleted **${result.deleted}** broken links.`
          : isAr
          ? `✅ تم فحص **${result.scanned}** رابط — جميع روابطك تعمل بشكل سليم.`
          : `✅ Scanned **${result.scanned}** bookmarks — 0 broken links.`
      );
    } else if (act === "audit-links" && auditAllSavedWebsites) {
      const brokenCount = await auditAllSavedWebsites();
      appendNote(
        brokenCount > 0
          ? isAr
            ? `⚠️ اكتمل الفحص: تم رصد **${brokenCount}** رابط مكسور. يمكنك طلب حذفه الآن.`
            : `⚠️ Audit complete: Flagged **${brokenCount}** broken links.`
          : isAr
          ? `✅ اكتمل الفحص: جميع الروابط المحفوظة سليمة (0 مكسور).`
          : `✅ Audit complete: All links healthy.`
      );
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

      const reply = await AIService.sendChatMessage(apiMessages, bookmarks, emails, language, effectiveModel, {
        folders,
        tags,
        prompts,
        tokens
      });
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
        text: isAr ? "تم مسح مفتاح Groq الداخلي." : "Cleared in-app Groq key."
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
          text: isAr ? `✅ المفتاح شغال وتم حفظه (${check.detail})` : `✅ Key verified & saved (${check.detail})`
        });
        const health = await AIService.checkServerAiHealth();
        setAiHealth(health);
      } else {
        setKeyStatusMsg({
          ok: false,
          text: isAr ? `❌ المفتاح غير صالح: ${check.detail}` : `❌ Invalid key: ${check.detail}`
        });
      }
    } catch (err: any) {
      setKeyStatusMsg({
        ok: false,
        text: err?.message || (isAr ? "تعذر التحقق من المفتاح." : "Key verification failed.")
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
      ? isAr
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
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl shadow-2xl w-85 h-[32rem] mb-4 flex flex-col justify-between overflow-hidden sm:w-96"
        >
          {/* Header */}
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
                title={isAr ? "مفتاح Groq والمحرك الداخلي" : "In-App AI Key Settings"}
              >
                <KeyRound className="h-4 w-4" />
              </button>
              <button
                id="btn_clear_chat_history"
                type="button"
                onClick={clearChat}
                className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition cursor-pointer"
                title={isAr ? "إعادة ضبط المحادثة" : "Reset chat"}
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                id="btn_close_ai_dialog"
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-white/10 text-white/85 hover:text-white rounded-lg transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Model Toggle */}
          <div
            className="bg-slate-50 dark:bg-gray-950 px-4 py-2 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between gap-2 text-xs"
            style={{ direction: isAr ? "rtl" : "ltr" }}
          >
            <span className="text-gray-500 font-sans font-bold text-[10px] shrink-0">
              {isAr ? "⚡ المحرك:" : "⚡ Engine:"}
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
              <option value="auto">{isAr ? "تلقائي ذكي (Groq + محرك داخلي)" : "Auto Smart (Groq + Built-in)"}</option>
              <option value={LOCAL_BUILTIN_MODEL_ID}>
                {isAr ? "🏠 المحرك الذكي الداخلي (بدون مفتاح)" : "🏠 Built-in Local Engine (Zero-Key)"}
              </option>
              <option value="gpt-oss-120b">{isAr ? "GPT-OSS 120B (مجاني)" : "GPT-OSS 120B (Free)"}</option>
              <option value="gpt-oss-20b">{isAr ? "GPT-OSS 20B (سريع)" : "GPT-OSS 20B (Fast)"}</option>
              <option value="qwen3">{isAr ? "Qwen 3.8 27B (مجاني)" : "Qwen 3.8 27B (Free)"}</option>
              <option value="allam-2-7b">{isAr ? "ALLaM 2 7B (عربي)" : "ALLaM 2 7B (Arabic)"}</option>
            </select>
          </div>

          {/* Collapsible Key Panel */}
          {showAiConfig && (
            <div
              id="ai_inapp_config_panel"
              className="bg-indigo-50/80 dark:bg-gray-800/90 border-b border-indigo-200 dark:border-gray-700 px-4 py-3 space-y-2.5 text-xs"
              style={{ direction: isAr ? "rtl" : "ltr" }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-indigo-900 dark:text-indigo-200 text-[11px] flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                  {isAr ? "تشغيل الذكاء الاصطناعي من داخل البرنامج" : "Run AI Inside App"}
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
                      ? isAr ? "سيرفر متصل" : "Server Ready"
                      : aiHealth.hasClientKey
                      ? isAr ? "مفتاح داخلي نشط" : "In-App Key Active"
                      : isAr ? "وضع المحرك الداخلي" : "Local Fallback"}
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
                  {testingKey ? "..." : inlineGroqKey.trim() ? (isAr ? "اختبار وحفظ" : "Verify & Save") : (isAr ? "مسح" : "Clear")}
                </button>
              </div>

              {keyStatusMsg && (
                <p className={`text-[10px] font-semibold flex items-center gap-1 ${keyStatusMsg.ok ? "text-emerald-700 dark:text-emerald-300" : "text-rose-600 dark:text-rose-400"}`}>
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
                <span>{isAr ? "تفعيل المحرك الداخلي الفوري (بدون مفتاح)" : "Activate Built-in Local AI"}</span>
              </button>
            </div>
          )}

          {/* Conversation Scroller */}
          <div
            id="ai_chat_stream_scroller"
            ref={chatScrollerRef}
            className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-gray-50/60 dark:bg-gray-950/30"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2.5 max-w-[88%] ${m.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                {m.role !== "user" && (
                  <div className="h-8 w-8 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 rounded-xl flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-900">
                    <Sparkles className="h-4 w-4" />
                  </div>
                )}

                <div className="space-y-1.5">
                  <div
                    className={`rounded-2xl px-4 py-2 text-xs font-sans whitespace-pre-wrap leading-relaxed shadow-sm break-words ${
                      m.role === "user"
                        ? "bg-indigo-600 text-white"
                        : "bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-800"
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
                        <span>{isAr ? "تشغيل بالمحرك الداخلي" : "Run Locally"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAiConfig(true)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer shadow-sm"
                      >
                        <KeyRound className="h-3 w-3" />
                        <span>{isAr ? "إدخال مفتاح Groq" : "Groq Key"}</span>
                      </button>
                    </div>
                  )}

                  <span className="text-[9px] text-gray-400 block px-1 text-right font-mono">
                    {new Date(m.createdAt).toLocaleTimeString(isAr ? "ar-EG" : "en-US", {
                      hour: "numeric",
                      minute: "2-digit"
                    })}
                  </span>
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-2.5 max-w-[85%] mr-auto items-center" id="ai_thinking_state">
                <div className="h-8 w-8 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 rounded-xl flex items-center justify-center shrink-0 border border-indigo-100 animate-spin">
                  <Loader2 className="h-4 w-4" />
                </div>
                <span className="text-[10px] text-gray-400 font-sans italic">
                  {selectedModel === LOCAL_BUILTIN_MODEL_ID
                    ? isAr ? "جاري التنفيذ عبر المحرك الداخلي..." : "Running locally..."
                    : isAr ? "جاري التنفيذ الذكي..." : "Thinking via AI..."}
                </span>
              </div>
            )}
          </div>

          {/* Quick Suggestion */}
          {messages.length === 1 && (
            <div className="px-5 pb-2 bg-gray-50/50 dark:bg-transparent" id="suggested_chat_bubbles">
              <button
                id="btn_run_ai_example_query"
                type="button"
                onClick={() => setInputMsg(t("aiExample"))}
                className="w-full text-left font-sans bg-white dark:bg-gray-800 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950 border border-gray-200 dark:border-gray-700 rounded-xl px-3.5 py-2.5 text-[11px] text-gray-500 font-medium transition cursor-pointer flex items-center gap-1.5 leading-snug"
              >
                <Info className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">{t("aiExample")}</span>
              </button>
            </div>
          )}

          {/* Input Form */}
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
              className="flex-1 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 text-xs px-3.5 py-2.5 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 font-sans leading-normal disabled:opacity-50"
            />
            <button
              type="submit"
              id="ai_chat_send_button"
              disabled={!inputMsg.trim() || loading}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white rounded-xl p-2.5 cursor-pointer transition shrink-0 flex items-center justify-center shadow"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Launcher Bubble */}
      <button
        id="ai_chatbot_main_toggle"
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="h-14 w-14 bg-indigo-600 hover:bg-indigo-700 hover:scale-105 active:scale-95 text-white rounded-full flex items-center justify-center shadow-lg transition-transform cursor-pointer shadow-indigo-600/25 relative"
        title={isAr ? "اسأل المساعد الذكي الشامل" : "Ask Smart AI"}
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <div className="relative">
            <MessageSquare className="h-6 w-6" />
            <Sparkles className="h-3 w-3 text-amber-300 fill-amber-300 absolute -top-1.5 -right-1.5 animate-bounce" />
          </div>
        )}
      </button>
    </div>
  );
}
