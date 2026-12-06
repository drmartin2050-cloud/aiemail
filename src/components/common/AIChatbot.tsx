/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import { Bookmark, EmailContact, ChatMessage, PriorityType } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { AIService } from "../../services/api";
import { Sparkles, MessageSquare, X, Send, Trash2, ArrowUpDown, Loader2, Info } from "lucide-react";

interface AIChatbotProps {
  bookmarks: Bookmark[];
  emails: EmailContact[];
  refreshAll: () => Promise<void>;
  mergeDuplicates: () => Promise<{ mergedBookmarks: number; mergedEmails: number }>;
  onSaveBookmark?: (b: any) => Promise<any>;
  onSaveEmail?: (e: any) => Promise<any>;
  onScanAndDeleteBroken?: (permanent?: boolean) => Promise<{ scanned: number; deleted: number }>;
  auditAllSavedWebsites?: () => Promise<number>;
}

export function AIChatbot({ 
  bookmarks, 
  emails, 
  refreshAll, 
  mergeDuplicates,
  onSaveBookmark,
  onSaveEmail,
  onScanAndDeleteBroken,
  auditAllSavedWebsites
}: AIChatbotProps) {
  const { t, language } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const saved = localStorage.getItem("sm_preferred_ai_model");
    if (!saved || saved === "groq-70b") return "auto";
    if (saved === "gemini-concise") return "gpt-oss-20b";
    return saved;
  });
  const [lastModelUsed, setLastModelUsed] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMsg, setInputMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const chatScrollerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Scroll to bottom on new messages
    if (chatScrollerRef.current) {
      chatScrollerRef.current.scrollTop = chatScrollerRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  // Insert initial help bubble if history is vacant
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

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputMsg.trim();
    if (!trimmed || loading) return;

    setInputMsg("");
    setLoading(true);

    const userMessage: ChatMessage = {
      id: Math.random().toString(36).substring(3),
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString()
    };

    const currentMessages = [...messages, userMessage];
    setMessages(currentMessages);

    try {
      // Map state representations for API consumption
      const apiMessages = currentMessages.map((m) => ({
        role: m.role,
        content: m.content
      }));

      const reply = await AIService.sendChatMessage(apiMessages, bookmarks, emails, language, selectedModel);
      if (reply.modelUsed) {
        setLastModelUsed(reply.modelUsed);
      }

      const assistantMessage: ChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content: reply.text,
        createdAt: new Date().toISOString()
      };

      setMessages((prev) => [...prev, assistantMessage]);

      // Check if action returned
      if (reply.action === "merge-duplicates") {
        setLoading(true);
        const results = await mergeDuplicates();
        const actionDoneMessage: ChatMessage = {
          id: Math.random().toString(36).substring(3),
          role: "assistant",
          content: language === "ar"
            ? `✅ اكتمل دمج مصفوفات البيانات المكررة بنجاح!
               - المواقع المدمجة: دمج **${results.mergedBookmarks}** رابط.
               - الاتصالات المكررة: دمج **${results.mergedEmails}** بريد إلكتروني.`
            : `✅ Duplicate merging completed successfully!
               - Bookmarks Consolidated: **${results.mergedBookmarks}** duplicate links removed.
               - Email Contacts Cleaned: **${results.mergedEmails}** throwaway nodes merged.`,
          createdAt: new Date().toISOString()
        };
        setMessages((prev) => [...prev, actionDoneMessage]);
      } else if (reply.action === "save-bookmark" && reply.payload && onSaveBookmark) {
        setLoading(true);
        let hostname = "example.com";
        try {
          hostname = new URL(reply.payload.url).hostname;
        } catch {}
        const faviconUrl = `https://www.google.com/s2/favicons?domain=${hostname}&sz=128`;
        await onSaveBookmark({
          ...reply.payload,
          faviconUrl,
          isBroken: false,
          favorite: false,
          createdAt: new Date().toISOString()
        });
        await refreshAll();
        const actionDoneMessage: ChatMessage = {
          id: Math.random().toString(36).substring(3),
          role: "assistant",
          content: language === "ar"
            ? `✅ تم بنجاح حفظ موقع الويب بالذكاء الاصطناعي!
               - الاسم: **${reply.payload.title}**
               - الرابط: ${reply.payload.url}
               - التصنيف: **${reply.payload.category || 'OTHER'}**`
            : `✅ Bookmark successfully saved via AI!
               - Title: **${reply.payload.title}**
               - Link: ${reply.payload.url}
               - Category: **${reply.payload.category || 'OTHER'}**`,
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
        const actionDoneMessage: ChatMessage = {
          id: Math.random().toString(36).substring(3),
          role: "assistant",
          content: language === "ar"
            ? `✅ تم بنجاح حفظ جهة الاتصال بالذكاء الاصطناعي!
               - الاسم: **${reply.payload.name || reply.payload.email}**
               - البريد الإلكتروني: ${reply.payload.email}
               - الشركة: **${reply.payload.company || 'غير محددة'}**`
            : `✅ Email contact successfully indexed via AI!
               - Name: **${reply.payload.name || reply.payload.email}**
               - Email: ${reply.payload.email}
               - Company: **${reply.payload.company || 'Unspecified'}**`,
          createdAt: new Date().toISOString()
        };
        setMessages((prev) => [...prev, actionDoneMessage]);
      } else if (reply.action === "delete-broken-links" && onScanAndDeleteBroken) {
        setLoading(true);
        const permanent = Boolean(reply.payload?.permanent);
        const result = await onScanAndDeleteBroken(permanent);
        const actionDoneMessage: ChatMessage = {
          id: Math.random().toString(36).substring(3),
          role: "assistant",
          content: result.deleted > 0
            ? (language === "ar"
                ? `✅ تم فحص **${result.scanned}** رابط وحذف **${result.deleted}** من الروابط المكسورة ${permanent ? "نهائياً" : "ونقلها إلى سلة المهملات"}.`
                : `✅ Scanned **${result.scanned}** bookmarks and deleted **${result.deleted}** broken links ${permanent ? "permanently" : "(moved to Trash)"}.`)
            : (language === "ar"
                ? `✅ تم فحص **${result.scanned}** رابط — جميع روابطك تعمل بشكل سليم ولا توجد روابط مكسورة.`
                : `✅ Scanned **${result.scanned}** bookmarks — all links are reachable with 0 broken links.`),
          createdAt: new Date().toISOString()
        };
        setMessages((prev) => [...prev, actionDoneMessage]);
      } else if (reply.action === "audit-links" && auditAllSavedWebsites) {
        setLoading(true);
        const brokenCount = await auditAllSavedWebsites();
        const actionDoneMessage: ChatMessage = {
          id: Math.random().toString(36).substring(3),
          role: "assistant",
          content: brokenCount > 0
            ? (language === "ar"
                ? `⚠️ اكتمل الفحص الحقيقي: تم رصد **${brokenCount}** رابط مكسور أو لا يستجيب. يمكنك قول "امسح الروابط المكسورة" لحذفها فوراً.`
                : `⚠️ Live audit completed: Found **${brokenCount}** unreachable links. You can ask me to delete broken links anytime.`)
            : (language === "ar"
                ? `✅ اكتمل الفحص الحقيقي: جميع الروابط المحفوظة سليمة (0 رابط مكسور).`
                : `✅ Live audit completed: All saved links are healthy (0 broken).`),
          createdAt: new Date().toISOString()
        };
        setMessages((prev) => [...prev, actionDoneMessage]);
      }
    } catch (err: any) {
      console.error("AI Communication crashed:", err);
      const errMessage: ChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content: err?.message ? `${t("aiError")}\n(${err.message})` : t("aiError"),
        createdAt: new Date().toISOString()
      };
      setMessages((prev) => [...prev, errMessage]);
    } finally {
      setLoading(false);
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

  return (
    <div id="ai_chatbot_floating_mount" className="fixed bottom-6 right-6 z-50 flex flex-col items-end rtl:right-auto rtl:left-6">
      
      {/* Dynamic Chat Dialog Card Drawer Panel */}
      {isOpen && (
        <div
          id="ai_chat_window"
          className="bg-white dark:bg-gray-900 border border-gray-205 dark:border-gray-800 rounded-3xl shadow-xl w-85 h-120 mb-4 flex flex-col justify-between overflow-hidden sm:w-96"
        >
          {/* Panel Header */}
          <div className="bg-indigo-600 px-5 py-4 text-white flex items-center justify-between" id="ai_chat_header">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-indigo-200 fill-indigo-200/20 animate-pulse" />
              <div>
                <h3 className="text-sm font-sans font-extrabold select-none">{t("aiChatTitle")}</h3>
                <span className="text-[10px] font-semibold text-indigo-200 flex items-center gap-1 select-none">
                  Model: {lastModelUsed || (
                    selectedModel === "gpt-oss-20b" ? "openai/gpt-oss-20b" :
                    selectedModel === "gpt-oss-120b" ? "openai/gpt-oss-120b" :
                    selectedModel === "qwen3" ? "qwen/qwen3.8-27b" :
                    selectedModel === "allam-2-7b" ? "allam-2-7b" :
                    "Auto Free (gpt-oss-120b)"
                  )}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                id="btn_clear_chat_history"
                onClick={clearChat}
                className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white rounded-lg transition"
                title="إعادة ضبط المحادثة"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                id="btn_close_ai_dialog"
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-white/10 text-white/85 hover:text-white rounded-lg transition cursor-pointer"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>

          {/* Subheader Model Toggle Selector */}
          <div className="bg-slate-50 dark:bg-gray-850 px-4 py-2 border-b border-gray-150 dark:border-gray-800/80 flex items-center justify-between gap-2 text-xs" style={{ direction: language === "ar" ? "rtl" : "ltr" }}>
            <span className="text-gray-500 font-sans font-bold text-[10px] shrink-0">
              {language === "ar" ? "⚡ النموذج المجاني:" : "⚡ Free Model:"}
            </span>
            <select
              value={selectedModel}
              onChange={(e) => {
                const choice = e.target.value;
                setSelectedModel(choice);
                setLastModelUsed(null);
                localStorage.setItem("sm_preferred_ai_model", choice);
              }}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-[10px] font-sans font-bold rounded-lg px-2 py-1 text-gray-800 dark:text-gray-200 focus:outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500 max-w-[210px]"
            >
              <option value="auto">{language === "ar" ? "تلقائي ذكي (أفضل نموذج مجاني متاح)" : "Auto Best Free Model (Fallback)"}</option>
              <option value="gpt-oss-120b">{language === "ar" ? "GPT-OSS 120B (مجاني - الأقوى)" : "GPT-OSS 120B (Free Flagship)"}</option>
              <option value="gpt-oss-20b">{language === "ar" ? "GPT-OSS 20B (مجاني - فائق السرعة)" : "GPT-OSS 20B (Free Ultra-Fast)"}</option>
              <option value="qwen3">{language === "ar" ? "Qwen 3.8 27B (مجاني - متعدد المهام)" : "Qwen 3.8 27B (Free Versatile)"}</option>
              <option value="allam-2-7b">{language === "ar" ? "ALLaM 2 7B (مجاني - داعم للعربية)" : "ALLaM 2 7B (Free Arabic-Tuned)"}</option>
            </select>
          </div>

          {/* Conversation Core Scroller Body */}
          <div
            id="ai_chat_stream_scroller"
            ref={chatScrollerRef}
            className="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-gray-50/50 dark:bg-gray-950/20"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2.5 max-w-[85%] ${m.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                {m.role !== "user" && (
                  <div className="h-8 w-8 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 rounded-xl flex items-center justify-center shrink-0 border border-indigo-150/40">
                    <Sparkles className="h-4 w-4 fill-indigo-500/10" />
                  </div>
                )}
                
                <div className="space-y-1">
                  <div
                    className={`rounded-2xl px-4 py-2 text-xs font-sans whitespace-pre-wrap leading-relaxed shadow-sm break-words ${
                      m.role === "user"
                        ? "bg-indigo-600 text-white border border-indigo-75"
                        : "bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 border border-gray-150/45 dark:border-gray-800"
                    }`}
                  >
                    {m.content}
                  </div>
                  <span className="text-[9px] text-gray-400 block px-1 text-right font-mono">
                    {new Date(m.createdAt).toLocaleTimeString(language === "ar" ? "ar-EG" : "en-US", { hour: "numeric", minute: "2-digit" })}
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
                  {language === "ar"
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
        title="اسأل المساعد الذكي"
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
