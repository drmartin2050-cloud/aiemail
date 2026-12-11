/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import * as XLSX from "xlsx";
import { Bookmark, EmailContact, Folder, Tag, AIPrompt, ChatMessage, PriorityType, ApiToken } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  AIService,
  ChatAttachment,
  DownloadFilePayload,
  GeneratedImageResult,
  WebImageResult,
  UNIVERSAL_AI_PRESETS,
  inferClientProviderFromKey
} from "../../services/api";
import { ApiTokenProvider } from "../../types";
import { normalizeHttpUrl, buildFaviconForUrl, deriveReadableTitleFromUrl } from "../../services/db";
import { LOCAL_BUILTIN_MODEL_ID, normalizeArabicAndText } from "../../services/localAiEngine";
import { useVoiceInput } from "../../hooks/useVoiceInput";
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
  EyeOff,
  Paperclip,
  Mic,
  MicOff,
  Download,
  Image as ImageIcon,
  Globe,
  FileText,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  ExternalLink,
  BookmarkPlus,
  Images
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

interface MessageAttachmentPreview {
  name: string;
  mimeType: string;
  size: number;
  previewDataUrl?: string;
}

interface ExtendedChatMessage extends ChatMessage {
  isError?: boolean;
  retryPrompt?: string;
  attachments?: MessageAttachmentPreview[];
  generatedImage?: GeneratedImageResult;
  webImages?: WebImageResult[];
  webSources?: { title: string; url: string }[];
  downloadFile?: DownloadFilePayload;
}

const TEXT_FILE_EXTENSIONS = new Set([
  "txt", "md", "json", "csv", "tsv", "eml", "vcf", "html", "htm", "xml", "ts", "tsx", "js", "jsx", "css", "scss", "sql", "yaml", "yml", "log", "svg", "env", "ini", "conf", "cfg", "list", "accounts", "urls", "py", "sh", "bat"
]);

const SPREADSHEET_EXTENSIONS = new Set(["xlsx", "xls", "ods"]);

function getImportedSsoEmails(): string[] {
  try {
    const raw = localStorage.getItem("sm_sso_emails_list");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.map((x) => String(x || "").trim()).filter((x) => x.includes("@"))
      : [];
  } catch {
    return [];
  }
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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
  const [isExpanded, setIsExpanded] = useState(false);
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
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<ChatAttachment[]>([]);
  const [sessionAttachments, setSessionAttachments] = useState<ChatAttachment[]>([]);

  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const savedAiCfg = AIService.getInlineAiConfig();
  const [inlineProvider, setInlineProvider] = useState<string>(
    () => (savedAiCfg.provider && savedAiCfg.provider !== "none" ? savedAiCfg.provider : "groq")
  );
  const [inlineGroqKey, setInlineGroqKey] = useState<string>(() => savedAiCfg.apiKey || "");
  const [inlineBaseUrl, setInlineBaseUrl] = useState<string>(
    () => savedAiCfg.baseUrl || UNIVERSAL_AI_PRESETS.groq.baseUrl
  );
  const [inlineModel, setInlineModel] = useState<string>(
    () => savedAiCfg.model || UNIVERSAL_AI_PRESETS.groq.defaultModel
  );
  const [showKeyText, setShowKeyText] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [keyStatusMsg, setKeyStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [aiHealth, setAiHealth] = useState<{
    backendAvailable: boolean;
    groqConfigured: boolean;
    aiConfigured: boolean;
    activeProvider: string;
    activeModel: string;
    geminiConfigured: boolean;
    serverEnvConfigured: boolean;
    hasClientKey: boolean;
  } | null>(null);

  const chatScrollerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { isListening, isTranscribing, voiceError, toggleListening } = useVoiceInput({
    language,
    onTranscript: (spoken) => {
      setInputMsg((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
    }
  });

  useEffect(() => {
    if (chatScrollerRef.current) {
      chatScrollerRef.current.scrollTop = chatScrollerRef.current.scrollHeight;
    }
  }, [messages, isOpen, showAiConfig, pendingAttachments.length, loading]);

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

  useEffect(() => {
    return () => {
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const appendAssistantRichMessage = (partial: Omit<ExtendedChatMessage, "id" | "role" | "createdAt">) => {
    setMessages((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        createdAt: new Date().toISOString(),
        ...partial
      }
    ]);
  };

  const appendNote = (content: string) => {
    appendAssistantRichMessage({ content });
  };

  const readFilesIntoQueue = async (files: FileList | File[]) => {
    const arr = Array.from(files).slice(0, 5);
    const parsed: ChatAttachment[] = [];

    for (const file of arr) {
      if (file.size > 12 * 1024 * 1024) {
        appendNote(
          isAr
            ? `⚠️ حجم الملف **${file.name}** يتجاوز 12 ميجابايت.`
            : `⚠️ File **${file.name}** exceeds the 12 MB limit.`
        );
        continue;
      }

      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      const mimeType =
        file.type ||
        (ext === "pdf"
          ? "application/pdf"
          : ext === "csv"
          ? "text/csv"
          : ext === "xlsx"
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : ext === "xls"
          ? "application/vnd.ms-excel"
          : "text/plain");

      // 1. Spreadsheets (.xlsx / .xls / .ods) -> convert sheets to structured CSV text
      if (SPREADSHEET_EXTENSIONS.has(ext)) {
        try {
          const buf = await file.arrayBuffer();
          const workbook = XLSX.read(buf, { type: "array" });
          const sheetBlocks: string[] = [];
          for (const sheetName of workbook.SheetNames) {
            const sheet = workbook.Sheets[sheetName];
            const csv = XLSX.utils.sheet_to_csv(sheet).trim();
            if (csv) {
              sheetBlocks.push(`=== Sheet: ${sheetName} ===\n${csv}`);
            }
          }
          const textContent = sheetBlocks.join("\n\n");
          parsed.push({
            name: file.name,
            mimeType,
            size: file.size,
            textContent: textContent || "(Empty spreadsheet)"
          });
          continue;
        } catch {
          // Fall through to binary reader if corrupted/unreadable
        }
      }

      const isKnownText =
        mimeType.startsWith("text/") ||
        mimeType === "application/json" ||
        mimeType === "application/xml" ||
        mimeType === "application/csv" ||
        TEXT_FILE_EXTENSIONS.has(ext);

      if (isKnownText) {
        const textContent = await file.text();
        parsed.push({
          name: file.name,
          mimeType,
          size: file.size,
          textContent
        });
        continue;
      }

      // 2. Smart heuristic for small non-media files (e.g. files without extensions or custom extensions)
      const isMediaOrPdf =
        mimeType.startsWith("image/") ||
        mimeType.startsWith("audio/") ||
        mimeType.startsWith("video/") ||
        mimeType === "application/pdf" ||
        ext === "pdf";

      if (!isMediaOrPdf && file.size <= 2 * 1024 * 1024) {
        try {
          const rawText = await file.text();
          if (rawText && !rawText.includes("\u0000")) {
            parsed.push({
              name: file.name,
              mimeType: mimeType || "text/plain",
              size: file.size,
              textContent: rawText
            });
            continue;
          }
        } catch {
          // Proceed as binary
        }
      }

      const dataBase64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Read error"));
        reader.readAsDataURL(file);
      });
      parsed.push({
        name: file.name,
        mimeType,
        size: file.size,
        dataBase64
      });
    }

    if (parsed.length > 0) {
      setPendingAttachments((prev) => [...prev, ...parsed].slice(0, 5));
    }
  };

  const handleToggleSpeech = async (msg: ExtendedChatMessage) => {
    if (speakingMsgId === msg.id) {
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setSpeakingMsgId(null);
      return;
    }

    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }

    const cleanText = msg.content.replace(/[*_`#]/g, "").trim();
    if (!cleanText) return;

    setSpeakingMsgId(msg.id);
    try {
      const tts = await AIService.generateSpeech(cleanText);
      const audio = new Audio(tts.audioDataUrl);
      activeAudioRef.current = audio;
      audio.onended = () => setSpeakingMsgId(null);
      audio.onerror = () => setSpeakingMsgId(null);
      await audio.play();
      return;
    } catch {
      // Fallback to browser free Web Speech API
      if ("speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(cleanText);
        utter.lang = /[\u0600-\u06FF]/.test(cleanText) ? "ar-SA" : "en-US";
        utter.onend = () => setSpeakingMsgId(null);
        utter.onerror = () => setSpeakingMsgId(null);
        window.speechSynthesis.speak(utter);
        return;
      }
      setSpeakingMsgId(null);
    }
  };

  const runDirectFreeImageGen = async (prompt: string, referenceImage?: { mimeType: string; dataBase64: string }) => {
    const clean = prompt.trim();
    if (!clean) return;
    const generated = await AIService.generateFreeImage(clean, referenceImage);
    appendAssistantRichMessage({
      content: isAr
        ? `🎨 تم إنشاء الصورة مجاناً بنجاح (${generated.provider === "pollinations-free" ? "Pollinations Free AI" : "رسم متجه مجاني SVG"}).`
        : `🎨 Generated free image (${generated.provider}).`,
      generatedImage: generated
    });
  };

  const runDirectWebImageSearch = async (query: string, count: number = 6) => {
    const clean = query.trim();
    if (!clean) return;
    const result = await AIService.searchWebImages(clean, count);
    if (result.images.length === 0) {
      appendNote(
        isAr
          ? `لم يتم العثور على صور مجانية مطابقة لـ "${clean}"، يمكنك تجربة كلمات بحث مختلفة أو توليد صورة مباشرة.`
          : `No free web images found for "${clean}". Try different keywords or generate an image instead.`
      );
      return;
    }
    appendAssistantRichMessage({
      content: isAr
        ? `🖼️ تم العثور على **${result.images.length}** صورة مجانية من الإنترنت لبحث "${clean}":`
        : `🖼️ Found **${result.images.length}** free web images for "${clean}":`,
      webImages: result.images
    });
  };

  const runDirectWebSearch = async (query: string) => {
    const clean = query.trim();
    if (!clean) return;
    const result = await AIService.searchWeb(clean, language);
    appendAssistantRichMessage({
      content: `🌐 ${result.answer}`,
      webSources: result.sources
    });
  };

  const executeAssistantAction = async (
    reply: {
      text: string;
      action?: string;
      payload?: any;
      modelUsed?: string;
    },
    sentAttachments: ChatAttachment[] = []
  ) => {
    const act = reply.action || "none";
    const p = reply.payload;

    if (act === "generate-image" && p?.prompt) {
      const refImg = sentAttachments.find((a) => a.mimeType.startsWith("image/") && a.dataBase64);
      await runDirectFreeImageGen(
        String(p.prompt),
        refImg?.dataBase64 ? { mimeType: refImg.mimeType, dataBase64: refImg.dataBase64 } : undefined
      );
    } else if (act === "web-image-search" && p?.query) {
      await runDirectWebImageSearch(String(p.query), Number(p.count) || 6);
    } else if (act === "web-search" && p?.query) {
      await runDirectWebSearch(String(p.query));
    } else if (act === "download-file" && p?.filename && typeof p?.content === "string") {
      const filePayload: DownloadFilePayload = {
        filename: String(p.filename),
        content: String(p.content),
        mimeType: String(p.mimeType || "text/plain;charset=utf-8")
      };
      AIService.downloadBlobFile(filePayload.filename, filePayload.content, filePayload.mimeType);
      appendAssistantRichMessage({
        content: isAr
          ? `📥 تم تجهيز وتنزيل الملف **${filePayload.filename}** بنجاح.`
          : `📥 Prepared and downloaded **${filePayload.filename}**.`,
        downloadFile: filePayload
      });
    } else if (act === "merge-duplicates") {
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
    } else if (act === "save-emails-batch" && p && Array.isArray(p.emails) && onSaveEmail) {
      const existingSet = new Set(emails.map((e) => e.email.trim().toLowerCase()));
      let savedCount = 0;
      let skippedCount = 0;

      for (const item of p.emails.slice(0, 200)) {
        const addr = String(typeof item === "string" ? item : item?.email || "")
          .trim()
          .toLowerCase();
        if (!addr || !addr.includes("@")) continue;
        if (existingSet.has(addr)) {
          skippedCount++;
          continue;
        }
        existingSet.add(addr);
        const [localPart, dom] = addr.split("@");
        const inferredName =
          (typeof item === "object" && item?.name) ||
          localPart
            .split(/[._-]+/)
            .filter(Boolean)
            .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
            .join(" ");
        await onSaveEmail({
          email: addr,
          name: inferredName || addr,
          domain: (typeof item === "object" && item?.domain) || dom || "example.com",
          company: (typeof item === "object" && item?.company) || (dom ? dom.split(".")[0].toUpperCase() : ""),
          category: (typeof item === "object" && item?.category) || "WORK",
          priority: PriorityType.MEDIUM,
          tags: Array.isArray(item?.tags) ? item.tags : ["imported"],
          notes: typeof item === "object" ? item?.notes : undefined
        });
        savedCount++;
      }

      await refreshAll();
      appendNote(
        isAr
          ? `✅ تم حفظ **${savedCount}** حساب بريد إلكتروني جديد في الدليل بنجاح${skippedCount > 0 ? ` (وتم تخطي ${skippedCount} حساب مسجل مسبقاً)` : ""}.`
          : `✅ Saved **${savedCount}** new email accounts to directory${skippedCount > 0 ? ` (${skippedCount} already existed)` : ""}.`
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

  const sendPromptWithModel = async (
    promptText: string,
    modelOverride?: string,
    directMode?: "generate-image" | "web-image-search" | "web-search"
  ) => {
    const trimmed = promptText.trim();
    const sentAttachments = [...pendingAttachments];
    if (!trimmed && sentAttachments.length === 0) return;
    if (loading) return;

    const effectiveModel = modelOverride || selectedModel;
    setLoading(true);
    setPendingAttachments([]);

    const displayPrompt =
      trimmed ||
      (isAr
        ? `تحليل الملفات المرفقة (${sentAttachments.map((a) => a.name).join(", ")})`
        : `Analyze attached files (${sentAttachments.map((a) => a.name).join(", ")})`);

    const userMessage: ExtendedChatMessage = {
      id: Math.random().toString(36).substring(3),
      role: "user",
      content: displayPrompt,
      createdAt: new Date().toISOString(),
      attachments: sentAttachments.map((a) => ({
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
        previewDataUrl: a.mimeType.startsWith("image/") ? a.dataBase64 : undefined
      }))
    };

    const currentMessages = [...messages, userMessage];
    setMessages(currentMessages);

    // Merge newly sent files with retained session attachments so follow-up questions in this chat still read them
    const nextSessionAttachments = [...sessionAttachments];
    for (const att of sentAttachments) {
      const idx = nextSessionAttachments.findIndex((x) => x.name === att.name && x.size === att.size);
      // Keep full attachment if it has textContent, otherwise retain metadata/text snapshot
      const stored: ChatAttachment = att.textContent
        ? att
        : { name: att.name, mimeType: att.mimeType, size: att.size, dataBase64: att.dataBase64 };
      if (idx >= 0) {
        nextSessionAttachments[idx] = stored;
      } else {
        nextSessionAttachments.push(stored);
      }
    }
    const cappedSessionAttachments = nextSessionAttachments.slice(-5);
    if (sentAttachments.length > 0) {
      setSessionAttachments(cappedSessionAttachments);
    }

    const effectiveAttachments: ChatAttachment[] =
      sentAttachments.length > 0
        ? [
            ...sentAttachments,
            ...sessionAttachments.filter(
              (s) => !sentAttachments.some((cur) => cur.name === s.name && cur.size === s.size)
            )
          ].slice(0, 5)
        : sessionAttachments;

    try {
      if (directMode === "generate-image") {
        const refImg = sentAttachments.find((a) => a.mimeType.startsWith("image/") && a.dataBase64);
        await runDirectFreeImageGen(
          displayPrompt,
          refImg?.dataBase64 ? { mimeType: refImg.mimeType, dataBase64: refImg.dataBase64 } : undefined
        );
        return;
      }
      if (directMode === "web-image-search") {
        await runDirectWebImageSearch(displayPrompt, 6);
        return;
      }
      if (directMode === "web-search") {
        await runDirectWebSearch(displayPrompt);
        return;
      }

      const apiMessages = currentMessages.map((m) => ({
        role: m.role,
        content: m.content
      }));

      const reply = await AIService.sendChatMessage(apiMessages, bookmarks, emails, language, effectiveModel, {
        folders,
        tags,
        prompts,
        tokens,
        ssoEmails: getImportedSsoEmails(),
        attachments: effectiveAttachments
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
      await executeAssistantAction(reply, sentAttachments);
    } catch (err: any) {
      const errMessage: ExtendedChatMessage = {
        id: Math.random().toString(36).substring(3),
        role: "assistant",
        content: err?.message ? `${t("aiError")}\n(${err.message})` : t("aiError"),
        createdAt: new Date().toISOString(),
        isError: true,
        retryPrompt: displayPrompt
      };
      setMessages((prev) => [...prev, errMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!inputMsg.trim() && pendingAttachments.length === 0) || loading) return;
    const text = inputMsg;
    setInputMsg("");
    await sendPromptWithModel(text);
  };

  const handleQuickToolAction = async (tool: "generate-image" | "web-image-search" | "web-search" | "export-json") => {
    if (loading) return;
    if (tool === "export-json") {
      const stamp = new Date().toISOString().slice(0, 10);
      const jsonContent = JSON.stringify({ exportedAt: new Date().toISOString(), bookmarks, emails, folders, tags }, null, 2);
      const payload: DownloadFilePayload = {
        filename: `workspace-backup-${stamp}.json`,
        content: jsonContent,
        mimeType: "application/json;charset=utf-8"
      };
      AIService.downloadBlobFile(payload.filename, payload.content, payload.mimeType);
      appendAssistantRichMessage({
        content: isAr
          ? `📦 تم تصدير وتنزيل ملف البيانات الكامل (${bookmarks.length} موقع، ${emails.length} إيميل) مجاناً.`
          : `📦 Exported and downloaded full workspace backup JSON.`,
        downloadFile: payload
      });
      return;
    }

    const q = inputMsg.trim();
    if (!q) {
      if (tool === "generate-image") {
        setInputMsg(isAr ? "اعمل لي صورة احترافية لـ " : "Generate a clean illustration of ");
      } else if (tool === "web-image-search") {
        setInputMsg(isAr ? "ابحث عن صور لـ " : "Search web images for ");
      } else if (tool === "web-search") {
        setInputMsg(isAr ? "ابحث في الإنترنت عن " : "Search the web for ");
      }
      return;
    }

    setInputMsg("");
    await sendPromptWithModel(q, undefined, tool);
  };

  const handleSaveAndTestInlineKey = async () => {
    const trimmed = inlineGroqKey.trim();
    if (!trimmed) {
      AIService.saveInlineAiConfig({ apiKey: "" });
      setKeyStatusMsg({
        ok: true,
        text: isAr ? "تم مسح مفتاح API المخصص." : "Cleared custom AI key."
      });
      const health = await AIService.checkServerAiHealth();
      setAiHealth(health);
      return;
    }

    const detectedProv = inlineProvider || inferClientProviderFromKey(trimmed);
    const preset = UNIVERSAL_AI_PRESETS[detectedProv] || UNIVERSAL_AI_PRESETS.custom;
    const effectiveBase = inlineBaseUrl.trim() || preset.baseUrl;
    const effectiveModel = inlineModel.trim() || preset.defaultModel;

    setTestingKey(true);
    setKeyStatusMsg(null);
    try {
      const check = await AIService.verifyApiToken({
        provider: detectedProv,
        tokenValue: trimmed,
        baseUrl: effectiveBase || undefined
      });
      if (check.valid) {
        AIService.saveInlineAiConfig({
          provider: detectedProv,
          apiKey: trimmed,
          baseUrl: effectiveBase,
          model: effectiveModel
        });
        if (onSaveToken) {
          await onSaveToken({
            name: `${preset.label.split("(")[0].trim()} Key`,
            provider: (detectedProv in UNIVERSAL_AI_PRESETS ? detectedProv : "custom") as ApiTokenProvider,
            tokenValue: trimmed,
            baseUrl: effectiveBase || undefined,
            model: effectiveModel || undefined,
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
          text: isAr ? `✅ المفتاح شغال وتم تفعيله (${check.detail})` : `✅ Key verified & activated (${check.detail})`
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
    setPendingAttachments([]);
    setSessionAttachments([]);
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
        ? "المحرك الذكي الداخلي (مجاني)"
        : "Built-in Local Engine (Free)"
      : lastModelUsed ||
        (selectedModel === "gemini-4-hydrogen"
          ? "Gemini 4 Hydrogen (Free)"
          : selectedModel === "gpt-oss-20b"
          ? "openai/gpt-oss-20b"
          : selectedModel === "gpt-oss-120b"
          ? "openai/gpt-oss-120b"
          : selectedModel === "qwen3"
          ? "qwen/qwen3.8-27b"
          : selectedModel === "allam-2-7b"
          ? "allam-2-7b"
          : isAr
          ? "الخدمات المتكاملة المجانية"
          : "Free Integrated AI");

  return (
    <div id="ai_chatbot_floating_mount" className="fixed bottom-6 right-6 z-50 flex flex-col items-end rtl:right-auto rtl:left-6">
      {isOpen && (
        <div
          id="ai_chat_window"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingFiles(true);
          }}
          onDragLeave={() => setIsDraggingFiles(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFiles(false);
            if (e.dataTransfer.files?.length) {
              void readFilesIntoQueue(e.dataTransfer.files);
            }
          }}
          className={`relative bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl shadow-2xl mb-4 flex flex-col justify-between overflow-hidden transition-all duration-200 ${
            isExpanded ? "w-[94vw] sm:w-[44rem] h-[82vh] max-h-[48rem]" : "w-[92vw] sm:w-[27rem] h-[36rem]"
          }`}
        >
          {isDraggingFiles && (
            <div className="absolute inset-0 z-30 bg-indigo-600/90 backdrop-blur-sm text-white flex flex-col items-center justify-center gap-2 p-6 text-center pointer-events-none">
              <Paperclip className="h-10 w-10 animate-bounce" />
              <p className="text-sm font-bold">
                {isAr ? "أفلت الملفات أو الصور أو الصوتيات هنا لإرفاقها" : "Drop files, images, PDFs, or audio here"}
              </p>
            </div>
          )}

          {/* Header */}
          <div className="bg-indigo-600 px-4 py-3 text-white flex items-center justify-between" id="ai_chat_header">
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
                id="btn_toggle_ai_expand"
                type="button"
                onClick={() => setIsExpanded((v) => !v)}
                className="p-1.5 hover:bg-white/10 text-white/90 hover:text-white rounded-lg transition cursor-pointer"
                title={isExpanded ? (isAr ? "تصغير النافذة" : "Compact view") : (isAr ? "توسيع النافذة" : "Expand view")}
              >
                {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
              <button
                id="btn_toggle_ai_inapp_config"
                type="button"
                onClick={() => setShowAiConfig((v) => !v)}
                className={`p-1.5 rounded-lg transition cursor-pointer ${
                  showAiConfig ? "bg-white text-indigo-700" : "hover:bg-white/10 text-white/90 hover:text-white"
                }`}
                title={isAr ? "مفتاح Groq والمحرك الداخلي" : "Groq Key & Local Engine"}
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
              {isAr ? "⚡ المحرك المجاني:" : "⚡ Free Engine:"}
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
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-[10px] font-sans font-bold rounded-lg px-2 py-1 text-gray-800 dark:text-gray-200 focus:outline-none cursor-pointer focus:ring-1 focus:ring-indigo-500 max-w-[240px]"
            >
              <option value="auto">
                {isAr
                  ? aiHealth?.hasClientKey
                    ? `تلقائي (${aiHealth.activeProvider.toUpperCase()} + Gemini + محلي)`
                    : "تلقائي شامل (خدمات مجانية + محلي)"
                  : "Auto All-in-One (Free)"}
              </option>
              {aiHealth?.hasClientKey && (
                <option value="active-vault">
                  {isAr
                    ? `🔑 مفتاح الخزنة النشط (${aiHealth.activeProvider}: ${aiHealth.activeModel})`
                    : `🔑 Active Vault Key (${aiHealth.activeProvider})`}
                </option>
              )}
              <option value="gemini-4-hydrogen">
                {isAr ? "✨ Gemini 4 Hydrogen (ملفات + بحث مجاني)" : "✨ Gemini 4 Hydrogen (Free Multimodal)"}
              </option>
              <option value={LOCAL_BUILTIN_MODEL_ID}>
                {isAr ? "🏠 المحرك الذكي الداخلي (بدون نت/مفتاح)" : "🏠 Built-in Local Engine (Offline Free)"}
              </option>
              <option value="gpt-oss-120b">{isAr ? "GPT-OSS 120B (Groq مجاني)" : "GPT-OSS 120B (Groq Free)"}</option>
              <option value="gpt-oss-20b">{isAr ? "GPT-OSS 20B (سريع مجاني)" : "GPT-OSS 20B (Fast Free)"}</option>
              <option value="qwen3">{isAr ? "Qwen 3.8 27B (مجاني)" : "Qwen 3.8 27B (Free)"}</option>
              <option value="allam-2-7b">{isAr ? "ALLaM 2 7B (عربي مجاني)" : "ALLaM 2 7B (Arabic Free)"}</option>
            </select>
          </div>

          {/* Collapsible Universal Free AI Key Panel */}
          {showAiConfig && (
            <div
              id="ai_inapp_config_panel"
              className="bg-indigo-50/80 dark:bg-gray-800/90 border-b border-indigo-200 dark:border-gray-700 px-4 py-3 space-y-2 text-xs"
              style={{ direction: isAr ? "rtl" : "ltr" }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-indigo-900 dark:text-indigo-200 text-[11px] flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-indigo-600" />
                  {isAr ? "ربط أي API ذكاء مجاني (Groq, OpenRouter, HF...)" : "Connect Any Free AI API Key"}
                </span>
                {aiHealth && (
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      aiHealth.hasClientKey || aiHealth.geminiConfigured || aiHealth.groqConfigured
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    }`}
                  >
                    {aiHealth.hasClientKey
                      ? isAr
                        ? `نشط: ${aiHealth.activeProvider.toUpperCase()}`
                        : `Active: ${aiHealth.activeProvider.toUpperCase()}`
                      : aiHealth.geminiConfigured
                      ? isAr
                        ? "خدمات مجانية متصلة"
                        : "Free Services Ready"
                      : isAr
                      ? "المحرك الداخلي"
                      : "Local Mode"}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-1.5" dir="ltr">
                <select
                  value={inlineProvider}
                  onChange={(e) => {
                    const p = e.target.value;
                    setInlineProvider(p);
                    const preset = UNIVERSAL_AI_PRESETS[p] || UNIVERSAL_AI_PRESETS.custom;
                    setInlineBaseUrl(preset.baseUrl);
                    setInlineModel(preset.defaultModel);
                  }}
                  className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 text-[10px] font-bold text-gray-800 dark:text-gray-200 cursor-pointer"
                >
                  {Object.entries(UNIVERSAL_AI_PRESETS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={inlineModel}
                  onChange={(e) => setInlineModel(e.target.value)}
                  placeholder="Model ID"
                  className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-2 py-1 text-[10px] font-mono text-gray-800 dark:text-gray-200"
                />
              </div>

              {inlineProvider === "custom" && (
                <input
                  type="text"
                  dir="ltr"
                  value={inlineBaseUrl}
                  onChange={(e) => setInlineBaseUrl(e.target.value)}
                  placeholder="https://your-provider.com/v1"
                  className="w-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1 text-[10px] font-mono text-gray-900 dark:text-white"
                />
              )}

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    id="input_inapp_groq_key"
                    type={showKeyText ? "text" : "password"}
                    value={inlineGroqKey}
                    onChange={(e) => {
                      const val = e.target.value;
                      setInlineGroqKey(val);
                      const detected = inferClientProviderFromKey(val);
                      if (detected !== "custom" && detected !== inlineProvider) {
                        const preset = UNIVERSAL_AI_PRESETS[detected];
                        if (preset) {
                          setInlineProvider(detected);
                          setInlineBaseUrl(preset.baseUrl);
                          setInlineModel(preset.defaultModel);
                        }
                      }
                    }}
                    placeholder="gsk_... / sk-or-... / hf_... / csk-..."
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
                  {testingKey ? "..." : inlineGroqKey.trim() ? (isAr ? "اختبار وحفظ" : "Verify & Save") : isAr ? "مسح" : "Clear"}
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
                <span>{isAr ? "تفعيل المحرك الداخلي الفوري (بدون مفتاح)" : "Activate Built-in Local AI"}</span>
              </button>
            </div>
          )}

          {/* Conversation Scroller */}
          <div
            id="ai_chat_stream_scroller"
            ref={chatScrollerRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-gray-50/60 dark:bg-gray-950/30"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex gap-2.5 max-w-[92%] ${m.role === "user" ? "ml-auto flex-row-reverse" : "mr-auto"}`}
              >
                {m.role !== "user" && (
                  <div className="h-8 w-8 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 rounded-xl flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-900">
                    <Sparkles className="h-4 w-4" />
                  </div>
                )}

                <div className="space-y-1.5 min-w-0 max-w-full">
                  {/* User Attached Files Preview */}
                  {m.attachments && m.attachments.length > 0 && (
                    <div className={`flex flex-wrap gap-1.5 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                      {m.attachments.map((att, idx) => (
                        <div
                          key={`${m.id}-att-${idx}`}
                          className="bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800 rounded-xl p-1.5 flex items-center gap-1.5 text-[10px] text-indigo-900 dark:text-indigo-100"
                        >
                          {att.previewDataUrl ? (
                            <img src={att.previewDataUrl} alt={att.name} className="h-8 w-8 rounded-lg object-cover" />
                          ) : (
                            <FileText className="h-4 w-4 text-indigo-600 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p className="font-bold truncate max-w-[140px]">{att.name}</p>
                            <p className="text-[9px] opacity-70">{formatBytes(att.size)}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Main Text Bubble */}
                  <div
                    className={`rounded-2xl px-4 py-2.5 text-xs font-sans whitespace-pre-wrap leading-relaxed shadow-sm break-words ${
                      m.role === "user"
                        ? "bg-indigo-600 text-white"
                        : "bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-gray-800"
                    }`}
                  >
                    {m.content}
                  </div>

                  {/* Generated Free Image Card */}
                  {m.generatedImage && (
                    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-2.5 space-y-2 shadow-sm">
                      <img
                        src={m.generatedImage.imageDataUrl}
                        alt={m.generatedImage.promptUsed}
                        className="w-full max-h-72 object-contain rounded-xl bg-slate-100 dark:bg-gray-950"
                      />
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10px] text-gray-500 truncate max-w-[190px]">
                          {m.generatedImage.promptUsed}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            AIService.downloadDataUrlFile(
                              `ai-image-${Date.now()}.${m.generatedImage?.mimeType.includes("svg") ? "svg" : "jpg"}`,
                              m.generatedImage!.imageDataUrl
                            )
                          }
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          <span>{isAr ? "تحميل الصورة" : "Download Image"}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Web Image Search Gallery */}
                  {m.webImages && m.webImages.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {m.webImages.map((img, idx) => (
                        <div
                          key={`${m.id}-wimg-${idx}`}
                          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden shadow-sm flex flex-col justify-between"
                        >
                          <a href={img.pageUrl} target="_blank" rel="noopener noreferrer" className="block bg-gray-100 dark:bg-gray-950">
                            <img
                              src={img.thumbnailUrl || img.imageUrl}
                              alt={img.title}
                              className="w-full h-24 object-cover hover:opacity-90 transition"
                              loading="lazy"
                            />
                          </a>
                          <div className="p-2 space-y-1.5">
                            <p className="text-[10px] font-semibold text-gray-800 dark:text-gray-200 line-clamp-1" title={img.title}>
                              {img.title}
                            </p>
                            <div className="flex items-center justify-between gap-1">
                              <button
                                type="button"
                                onClick={() => AIService.downloadExternalImage(img.imageUrl, `web-img-${idx + 1}`)}
                                className="flex-1 py-1 px-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                                title={isAr ? "تنزيل الصورة" : "Download image"}
                              >
                                <Download className="h-3 w-3" />
                                <span>{isAr ? "تنزيل" : "Save"}</span>
                              </button>
                              {onSaveBookmark && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onSaveBookmark({
                                      url: img.imageUrl,
                                      title: img.title || "Web Image",
                                      description: `Source: ${img.source}`,
                                      category: "OTHER",
                                      tags: ["image", img.source.toLowerCase()],
                                      faviconUrl: img.thumbnailUrl || img.imageUrl,
                                      isBroken: false,
                                      favorite: false
                                    });
                                    await refreshAll();
                                    appendNote(isAr ? `✅ تم حفظ رابط الصورة "${img.title}" في المواقع.` : `✅ Bookmarked image "${img.title}".`);
                                  }}
                                  className="p-1 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 cursor-pointer"
                                  title={isAr ? "حفظ في المواقع" : "Bookmark URL"}
                                >
                                  <BookmarkPlus className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Grounded Web Search Sources */}
                  {m.webSources && m.webSources.length > 0 && (
                    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-2.5 space-y-1.5">
                      <p className="text-[10px] font-bold text-gray-500 flex items-center gap-1">
                        <Globe className="h-3 w-3 text-indigo-500" />
                        <span>{isAr ? "مصادر من الإنترنت:" : "Web Sources:"}</span>
                      </p>
                      <div className="flex flex-col gap-1">
                        {m.webSources.map((src, idx) => (
                          <div key={`${m.id}-src-${idx}`} className="flex items-center justify-between gap-2 text-[10px]">
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 truncate min-w-0"
                            >
                              <ExternalLink className="h-3 w-3 shrink-0" />
                              <span className="truncate">{src.title || src.url}</span>
                            </a>
                            {onSaveBookmark && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onSaveBookmark({
                                    url: src.url,
                                    title: src.title || deriveReadableTitleFromUrl(src.url),
                                    description: isAr ? "محفوظ من نتائج بحث المساعد الذكي" : "Saved from AI web search",
                                    category: "OTHER",
                                    tags: ["web-search"],
                                    faviconUrl: buildFaviconForUrl(src.url),
                                    isBroken: false,
                                    favorite: false
                                  });
                                  await refreshAll();
                                  appendNote(isAr ? `✅ تم حفظ **${src.title || src.url}** في المواقع.` : `✅ Bookmarked **${src.title}**.`);
                                }}
                                className="px-1.5 py-0.5 rounded bg-gray-100 hover:bg-indigo-50 dark:bg-gray-800 text-gray-600 dark:text-gray-300 text-[9px] font-bold shrink-0 cursor-pointer"
                              >
                                {isAr ? "+ حفظ" : "+ Save"}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Downloadable File Card */}
                  {m.downloadFile && (
                    <div className="bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-emerald-950 dark:text-emerald-200 truncate">
                            {m.downloadFile.filename}
                          </p>
                          <p className="text-[9px] text-emerald-700 dark:text-emerald-400">
                            {formatBytes(m.downloadFile.content.length)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          AIService.downloadBlobFile(
                            m.downloadFile!.filename,
                            m.downloadFile!.content,
                            m.downloadFile!.mimeType
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        <span>{isAr ? "تنزيل الملف" : "Download"}</span>
                      </button>
                    </div>
                  )}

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

                  <div className="flex items-center justify-between gap-2 px-1">
                    {m.role === "assistant" && m.content ? (
                      <button
                        type="button"
                        onClick={() => void handleToggleSpeech(m)}
                        className="text-gray-400 hover:text-indigo-600 transition cursor-pointer flex items-center gap-1 text-[9px]"
                        title={isAr ? "قراءة الرد صوتياً (مجاني)" : "Read aloud"}
                      >
                        {speakingMsgId === m.id ? <VolumeX className="h-3 w-3 text-rose-500" /> : <Volume2 className="h-3 w-3" />}
                        <span>{speakingMsgId === m.id ? (isAr ? "إيقاف" : "Stop") : isAr ? "استماع" : "Speak"}</span>
                      </button>
                    ) : (
                      <span />
                    )}
                    <span className="text-[9px] text-gray-400 font-mono">
                      {new Date(m.createdAt).toLocaleTimeString(isAr ? "ar-EG" : "en-US", {
                        hour: "numeric",
                        minute: "2-digit"
                      })}
                    </span>
                  </div>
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
                    ? isAr
                      ? "جاري التنفيذ عبر المحرك الداخلي..."
                      : "Running locally..."
                    : isAr
                    ? "جاري التنفيذ الذكي..."
                    : "Thinking via AI..."}
                </span>
              </div>
            )}
          </div>

          {/* Quick Suggestion */}
          {messages.length === 1 && (
            <div className="px-4 pb-2 bg-gray-50/50 dark:bg-transparent" id="suggested_chat_bubbles">
              <button
                id="btn_run_ai_example_query"
                type="button"
                onClick={() => setInputMsg(t("aiExample"))}
                className="w-full text-left font-sans bg-white dark:bg-gray-800 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950 border border-gray-200 dark:border-gray-700 rounded-xl px-3.5 py-2 text-[11px] text-gray-500 font-medium transition cursor-pointer flex items-center gap-1.5 leading-snug"
              >
                <Info className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">{t("aiExample")}</span>
              </button>
            </div>
          )}

          {/* Active Session Memory Files Bar */}
          {sessionAttachments.length > 0 && pendingAttachments.length === 0 && (
            <div className="px-4 py-1.5 bg-slate-50 dark:bg-gray-950 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between gap-2 text-[10px]">
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold truncate">
                📎 {isAr ? "ملفات متاحة للمساعد في هذه المحادثة:" : "Active files in chat context:"}{" "}
                {sessionAttachments.map((a) => a.name).join(", ")}
              </span>
              <button
                type="button"
                onClick={() => setSessionAttachments([])}
                className="text-gray-400 hover:text-rose-500 font-bold shrink-0 cursor-pointer"
                title={isAr ? "إزالة ملفات الجلسة" : "Clear session files"}
              >
                {isAr ? "مسح" : "Clear"}
              </button>
            </div>
          )}

          {/* Queued Attachments Preview Bar */}
          {pendingAttachments.length > 0 && (
            <div className="px-4 py-2 bg-indigo-50/70 dark:bg-gray-850 border-t border-indigo-100 dark:border-gray-800 flex flex-wrap gap-1.5">
              {pendingAttachments.map((att, idx) => (
                <div
                  key={`queued-${idx}`}
                  className="bg-white dark:bg-gray-900 border border-indigo-200 dark:border-gray-700 rounded-lg px-2 py-1 flex items-center gap-1.5 text-[10px] text-gray-700 dark:text-gray-200 shadow-xs"
                >
                  {att.mimeType.startsWith("image/") && att.dataBase64 ? (
                    <img src={att.dataBase64} alt={att.name} className="h-5 w-5 rounded object-cover" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-indigo-500" />
                  )}
                  <span className="truncate max-w-[110px] font-medium">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => setPendingAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-gray-400 hover:text-rose-500 cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Voice / Error Status Strip */}
          {(isListening || isTranscribing || voiceError) && (
            <div className="px-4 py-1.5 bg-slate-50 dark:bg-gray-950 border-t border-gray-100 dark:border-gray-800 text-[10px] font-semibold flex items-center gap-1.5">
              {isListening && (
                <span className="text-rose-600 flex items-center gap-1 animate-pulse">
                  <Mic className="h-3 w-3" />
                  {isAr ? "جاري الاستماع الآن... اضغط الميكروفون للإيقاف" : "Listening now... click mic to stop"}
                </span>
              )}
              {isTranscribing && (
                <span className="text-indigo-600 flex items-center gap-1">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  {isAr ? "جاري تحويل الصوت إلى نص..." : "Transcribing audio..."}
                </span>
              )}
              {voiceError && <span className="text-amber-600">{voiceError}</span>}
            </div>
          )}

          {/* Free Integrated Quick Actions Bar */}
          <div className="px-3 py-1.5 border-t border-gray-100 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-950/60 flex items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2 py-1 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-indigo-400 text-[10px] font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1 shrink-0 cursor-pointer transition"
              title={isAr ? "رفع ملف أو صورة أو PDF أو صوت" : "Attach file, image, PDF, or audio"}
            >
              <Paperclip className="h-3 w-3 text-indigo-500" />
              <span>{isAr ? "ملف" : "File"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleQuickToolAction("generate-image")}
              className="px-2 py-1 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-indigo-400 text-[10px] font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1 shrink-0 cursor-pointer transition"
              title={isAr ? "توليد صورة مجانية بالذكاء الاصطناعي" : "Generate free AI image"}
            >
              <ImageIcon className="h-3 w-3 text-violet-500" />
              <span>{isAr ? "توليد صورة" : "Gen Image"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleQuickToolAction("web-image-search")}
              className="px-2 py-1 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-indigo-400 text-[10px] font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1 shrink-0 cursor-pointer transition"
              title={isAr ? "بحث وجلب صور مجانية من الإنترنت" : "Search web images"}
            >
              <Images className="h-3 w-3 text-sky-500" />
              <span>{isAr ? "صور نت" : "Web Images"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleQuickToolAction("web-search")}
              className="px-2 py-1 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-indigo-400 text-[10px] font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1 shrink-0 cursor-pointer transition"
              title={isAr ? "بحث مباشر على الإنترنت مجاناً" : "Free web search"}
            >
              <Globe className="h-3 w-3 text-emerald-500" />
              <span>{isAr ? "بحث نت" : "Web Search"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleQuickToolAction("export-json")}
              className="px-2 py-1 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 hover:border-indigo-400 text-[10px] font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1 shrink-0 cursor-pointer transition"
              title={isAr ? "تنزيل نسخة ملف لبيانات المساحة" : "Download workspace export file"}
            >
              <Download className="h-3 w-3 text-amber-500" />
              <span>{isAr ? "تنزيل ملف" : "Export"}</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            id="ai_chat_file_input"
            type="file"
            multiple
            accept="image/*,audio/*,.pdf,.txt,.md,.json,.csv,.tsv,.xlsx,.xls,.ods,.eml,.vcf,.html,.htm,.xml,.ts,.tsx,.js,.jsx,.css,.sql,.log,.svg,.env,.ini,.conf,.list"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                void readFilesIntoQueue(e.target.files);
                e.target.value = "";
              }
            }}
          />

          {/* Input Form */}
          <form
            id="ai_chat_prompt_form"
            onSubmit={handleSendMessage}
            className="border-t border-gray-100 dark:border-gray-800 px-3 py-2.5 flex items-center gap-1.5 bg-white dark:bg-gray-900"
          >
            <button
              id="ai_chat_attach_btn"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="p-2 rounded-xl text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition cursor-pointer shrink-0 disabled:opacity-40"
              title={isAr ? "إرفاق ملف / صورة / PDF / صوت" : "Attach file"}
            >
              <Paperclip className="h-4 w-4" />
            </button>

            <button
              id="ai_chat_voice_btn"
              type="button"
              onClick={toggleListening}
              disabled={loading || isTranscribing}
              className={`p-2 rounded-xl transition cursor-pointer shrink-0 ${
                isListening
                  ? "bg-rose-500 text-white animate-pulse"
                  : "text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50"
              } disabled:opacity-40`}
              title={isAr ? "تسجيل أو بحث بالصوت" : "Voice input"}
            >
              {isTranscribing ? <Loader2 className="h-4 w-4 animate-spin" /> : isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <input
              type="text"
              id="ai_chat_prompt_input"
              value={inputMsg}
              onChange={(e) => setInputMsg(e.target.value)}
              placeholder={
                isListening
                  ? isAr
                    ? "تحدث الآن..."
                    : "Speak now..."
                  : t("askAi")
              }
              disabled={loading}
              className="flex-1 bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 text-xs px-3 py-2.5 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 font-sans leading-normal disabled:opacity-50 min-w-0"
            />
            <button
              type="submit"
              id="ai_chat_send_button"
              disabled={(!inputMsg.trim() && pendingAttachments.length === 0) || loading}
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
