/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Bookmark, EmailContact, Folder, Tag, ChatMessage, CategoryType, PriorityType, AIPrompt, ApiToken } from "../types";

export const DEFAULT_SUPABASE_USER_ID = "default-user";

export function normalizeHttpUrl(rawInput: string): string {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

export function buildFaviconForUrl(url: string): string | undefined {
  try {
    const normalized = normalizeHttpUrl(url);
    if (!normalized) return undefined;
    const parsed = new URL(normalized);
    if (!parsed.hostname || !parsed.hostname.includes(".")) return undefined;
    return `https://www.google.com/s2/favicons?domain=${parsed.hostname}&sz=128`;
  } catch {
    return undefined;
  }
}

export function deriveReadableTitleFromUrl(rawUrl: string): string {
  try {
    const normalized = normalizeHttpUrl(rawUrl);
    if (!normalized) return "";
    const parsed = new URL(normalized);
    const host = parsed.hostname.replace(/^www\./, "");
    const brand = host.split(".")[0] || host;
    const prettyBrand = brand.charAt(0).toUpperCase() + brand.slice(1);
    const sub = parsed.pathname.replace(/^\/+|\/+$/g, "").split("/")[0];
    return sub ? `${prettyBrand} (${sub})` : prettyBrand;
  } catch {
    return rawUrl.trim();
  }
}

function safeParseArray<T>(raw: string | null): T[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const AI_CHAT_PROVIDERS = new Set<string>([
  "groq",
  "openrouter",
  "huggingface",
  "github",
  "cerebras",
  "sambanova",
  "mistral",
  "together",
  "deepseek",
  "cohere",
  "openai",
  "anthropic",
  "custom"
]);

export function inferAiProviderFromKey(rawKey: string): string | null {
  const k = rawKey.trim();
  if (!k) return null;
  if (k.startsWith("gsk_")) return "groq";
  if (k.startsWith("sk-or-")) return "openrouter";
  if (k.startsWith("hf_")) return "huggingface";
  if (k.startsWith("github_pat_") || k.startsWith("ghp_")) return "github";
  if (k.startsWith("csk-")) return "cerebras";
  if (k.startsWith("sk-ant-")) return "anthropic";
  if (k.startsWith("sk-")) return "openai";
  return null;
}

export function syncActiveGroqTokenCache(tokens: ApiToken[]) {
  try {
    const activeGroq = tokens.find((t) => t.provider === "groq" && t.isActive && t.tokenValue?.trim());
    if (activeGroq) {
      localStorage.setItem("sm_active_groq_token", activeGroq.tokenValue.trim());
      const preferredModel = activeGroq.model?.trim();
      if (preferredModel && !preferredModel.toLowerCase().includes("llama-3.3-70b-versatile")) {
        localStorage.setItem("sm_active_groq_model", preferredModel);
      } else {
        localStorage.removeItem("sm_active_groq_model");
      }
    } else {
      localStorage.removeItem("sm_active_groq_token");
      localStorage.removeItem("sm_active_groq_model");
    }

    const activeUniversalAi =
      tokens.find(
        (t) =>
          t.isActive &&
          t.tokenValue?.trim() &&
          AI_CHAT_PROVIDERS.has(String(t.provider || "").toLowerCase()) &&
          (t.provider !== "custom" || Boolean(t.baseUrl?.trim()))
      ) ||
      activeGroq;

    if (activeUniversalAi) {
      localStorage.setItem("sm_active_ai_provider", String(activeUniversalAi.provider || "groq"));
      localStorage.setItem("sm_active_ai_token", activeUniversalAi.tokenValue.trim());
      if (activeUniversalAi.baseUrl?.trim()) {
        localStorage.setItem("sm_active_ai_base_url", activeUniversalAi.baseUrl.trim());
      } else {
        localStorage.removeItem("sm_active_ai_base_url");
      }
      if (activeUniversalAi.model?.trim()) {
        localStorage.setItem("sm_active_ai_model", activeUniversalAi.model.trim());
      } else {
        localStorage.removeItem("sm_active_ai_model");
      }
    } else {
      localStorage.removeItem("sm_active_ai_provider");
      localStorage.removeItem("sm_active_ai_token");
      localStorage.removeItem("sm_active_ai_base_url");
      localStorage.removeItem("sm_active_ai_model");
    }
  } catch {
    // Ignore storage errors
  }
}

export class LocalDB {
  static getPrompts(): Promise<AIPrompt[]> {
    return new Promise((resolve) => {
      const parsed = safeParseArray<AIPrompt>(localStorage.getItem("sm_ai_prompts"));
      if (parsed === null) {
        const seedP: AIPrompt[] = [
          {
            id: "seed-p-1",
            titleAr: "هندسة الأكواد التفاعلية وكتابة تطبيقات ريأكت",
            titleEn: "Advanced React & Tailwind Component Architect",
            categoryAr: "تطوير الويب",
            categoryEn: "Web Development",
            targetProvider: "groq",
            promptText:
              "Act as an expert frontend engineer. Refactor the following React component code to make it highly modular, type-safe in TypeScript, styled with Tailwind CSS, and optimized to prevent redundant re-renders. Exclude third-party icon libraries other than lucide-react. Detail each chunk clearly.",
            createdAt: new Date().toISOString()
          },
          {
            id: "seed-p-2",
            titleAr: "تلخيص وتحليل مستندات البيانات الكبيرة فائقة السرعة",
            titleEn: "Ultra-Fast Document Analytics Summarizer",
            categoryAr: "تحليل البيانات",
            categoryEn: "Data Analytics",
            targetProvider: "groq",
            promptText:
              "Analyze the attached content for critical business objectives, key technical metrics, risks, and recommended actions. Formulate the response as a clean, markdown-formatted table with clear, high-density professional insights suited for executive reporting.",
            createdAt: new Date().toISOString()
          },
          {
            id: "seed-p-3",
            titleAr: "صياغة المبيعات والمحتوى التسويقي المقنع",
            titleEn: "High-Conversion SaaS Copywriter",
            categoryAr: "التسويق والكتابة",
            categoryEn: "Marketing & Copywriting",
            targetProvider: "chatgpt",
            promptText:
              "Draft highly compelling email copy targeting technical founders. The tone should be authoritative yet accessible. Frame our value proposition clearly around saving active development overhead and managing multi-user session tokens securely. Include 3 subject line options.",
            createdAt: new Date().toISOString()
          },
          {
            id: "seed-p-4",
            titleAr: "توليد نصوص وحوارات سيناريوهات الدعم الفني",
            titleEn: "Technical Support Response Automated Agent",
            categoryAr: "خدمة العملاء",
            categoryEn: "Customer Support",
            targetProvider: "openai",
            promptText:
              "Write a polite, structured, and technically accurate customer response template explaining domain token mismatches, recommending steps for clearing LocalStorage cookies and refreshing active dev-server configurations with a warm, expert tone.",
            createdAt: new Date().toISOString()
          }
        ];
        localStorage.setItem("sm_ai_prompts", JSON.stringify(seedP));
        resolve(seedP);
      } else {
        resolve(parsed);
      }
    });
  }

  static async savePrompt(p: Omit<AIPrompt, "id" | "createdAt"> & { id?: string }): Promise<AIPrompt> {
    const list = await this.getPrompts();
    const id = p.id || "p-" + Math.random().toString(36).substring(2, 9);
    const existing = list.find((x) => x.id === id);

    const fresh: AIPrompt = {
      ...existing,
      ...p,
      id,
      createdAt: existing?.createdAt || new Date().toISOString()
    } as AIPrompt;

    if (existing) {
      const idx = list.findIndex((x) => x.id === id);
      list[idx] = fresh;
    } else {
      list.unshift(fresh);
    }

    localStorage.setItem("sm_ai_prompts", JSON.stringify(list));
    return fresh;
  }

  static async deletePrompt(id: string): Promise<void> {
    const list = await this.getPrompts();
    const filtered = list.filter((x) => x.id !== id);
    localStorage.setItem("sm_ai_prompts", JSON.stringify(filtered));
  }

  static getBookmarks(): Promise<Bookmark[]> {
    return new Promise((resolve) => {
      const parsed = safeParseArray<Bookmark>(localStorage.getItem("sm_bookmarks"));
      if (parsed === null) {
        const seedB: Bookmark[] = [
          {
            id: "seed-b-1",
            userId: DEFAULT_SUPABASE_USER_ID,
            url: "https://console.groq.com/docs/overview",
            title: "Groq Cloud Developer Console",
            description: "Ultra-fast GPT-OSS & Qwen free inference documentation and developer API key console.",
            category: CategoryType.TECH,
            tags: ["ai", "groq", "learning"],
            favorite: true,
            isBroken: false,
            faviconUrl: "https://www.google.com/s2/favicons?domain=groq.com&sz=128",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          {
            id: "seed-b-2",
            userId: DEFAULT_SUPABASE_USER_ID,
            url: "https://tailwindcss.com",
            title: "Tailwind CSS Documentation",
            description: "High performance responsive CSS utility classes engine reference manual.",
            category: CategoryType.STUDY,
            tags: ["css", "styling", "web"],
            favorite: false,
            isBroken: false,
            faviconUrl: "https://www.google.com/s2/favicons?domain=tailwindcss.com&sz=128",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }
        ];
        localStorage.setItem("sm_bookmarks", JSON.stringify(seedB));
        resolve(seedB);
      } else {
        const cleaned = parsed.filter(
          (b) => b?.id !== "seed-b-3" && b?.url !== "https://broken-link-example-dead.local"
        );
        if (cleaned.length !== parsed.length) {
          localStorage.setItem("sm_bookmarks", JSON.stringify(cleaned));
        }
        resolve(cleaned);
      }
    });
  }

  static getEmails(): Promise<EmailContact[]> {
    return new Promise((resolve) => {
      const parsed = safeParseArray<EmailContact>(localStorage.getItem("sm_emails"));
      if (parsed === null) {
        const seedE: EmailContact[] = [
          {
            id: "seed-e-1",
            userId: DEFAULT_SUPABASE_USER_ID,
            email: "sundar@google.com",
            name: "Sundar Pichai",
            domain: "google.com",
            company: "Google LLC",
            category: CategoryType.WORK,
            tags: ["corporate", "vip", "tech"],
            favorite: true,
            priority: PriorityType.HIGH,
            notes: "Chief Executive Officer coordinates. Enterprise tech leadership contact.",
            communicationCount: 1,
            lastContacted: new Date().toISOString(),
            verified: true,
            isDisposable: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          {
            id: "seed-e-2",
            userId: DEFAULT_SUPABASE_USER_ID,
            email: "temp-spam-box@yopmail.com",
            name: "Disposable Account Block",
            domain: "yopmail.com",
            company: "YopMail Spam",
            category: CategoryType.OTHER,
            tags: ["blocked", "spam"],
            favorite: false,
            priority: PriorityType.LOW,
            notes: "An unsafe throwaway email created to demonstrate DNS MX & disposable threat filters.",
            communicationCount: 0,
            verified: false,
            isDisposable: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }
        ];
        localStorage.setItem("sm_emails", JSON.stringify(seedE));
        resolve(seedE);
      } else {
        resolve(parsed);
      }
    });
  }

  static getFolders(): Promise<Folder[]> {
    return new Promise((resolve) => {
      const parsed = safeParseArray<Folder>(localStorage.getItem("sm_folders"));
      if (parsed === null) {
        const seedF: Folder[] = [
          {
            id: "folder-1",
            userId: DEFAULT_SUPABASE_USER_ID,
            name: "المشاريع التقنية (Tech Projects)",
            parentId: null,
            type: "bookmark",
            createdAt: new Date().toISOString()
          },
          {
            id: "folder-2",
            userId: DEFAULT_SUPABASE_USER_ID,
            name: "جهات اتصال العمل (Work Contacts)",
            parentId: null,
            type: "email",
            createdAt: new Date().toISOString()
          }
        ];
        localStorage.setItem("sm_folders", JSON.stringify(seedF));
        resolve(seedF);
      } else {
        resolve(
          parsed.map((f) => ({
            ...f,
            type: f.type === "bookmark" || f.type === "email" || f.type === "all" ? f.type : "all"
          }))
        );
      }
    });
  }

  static getTags(): Promise<Tag[]> {
    return new Promise((resolve) => {
      const parsed = safeParseArray<Tag>(localStorage.getItem("sm_tags"));
      if (parsed === null) {
        const seedT: Tag[] = [
          { id: "tag-1", userId: DEFAULT_SUPABASE_USER_ID, name: "ai", color: "#6366f1" },
          { id: "tag-2", userId: DEFAULT_SUPABASE_USER_ID, name: "vip", color: "#f43f5e" },
          { id: "tag-3", userId: DEFAULT_SUPABASE_USER_ID, name: "learning", color: "#10b981" }
        ];
        localStorage.setItem("sm_tags", JSON.stringify(seedT));
        resolve(seedT);
      } else {
        resolve(parsed);
      }
    });
  }

  // --- SAVE MOTORS ---
  static async saveBookmark(b: Omit<Bookmark, "id" | "createdAt" | "updatedAt"> & { id?: string }): Promise<Bookmark> {
    const list = await this.getBookmarks();
    const id = b.id || "b-" + Math.random().toString(36).substring(2, 9);
    const existing = list.find((x) => x.id === id);

    const normalizedUrl = normalizeHttpUrl(b.url || existing?.url || "");
    const safeTitle = (b.title || "").trim() || deriveReadableTitleFromUrl(normalizedUrl) || normalizedUrl;
    const safeFavicon = b.faviconUrl || existing?.faviconUrl || buildFaviconForUrl(normalizedUrl);

    const fresh: Bookmark = {
      ...existing,
      ...b,
      id,
      userId: b.userId || existing?.userId || DEFAULT_SUPABASE_USER_ID,
      url: normalizedUrl,
      title: safeTitle,
      description: (b.description ?? existing?.description ?? "").trim(),
      category: b.category || existing?.category || CategoryType.OTHER,
      tags: Array.isArray(b.tags) ? b.tags : existing?.tags || [],
      favorite: typeof b.favorite === "boolean" ? b.favorite : Boolean(existing?.favorite),
      isBroken: typeof b.isBroken === "boolean" ? b.isBroken : Boolean(existing?.isBroken),
      faviconUrl: safeFavicon,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    } as Bookmark;

    if (existing) {
      const idx = list.findIndex((x) => x.id === id);
      list[idx] = fresh;
    } else {
      list.unshift(fresh);
    }

    localStorage.setItem("sm_bookmarks", JSON.stringify(list));
    return fresh;
  }

  static async saveEmail(e: Omit<EmailContact, "id" | "createdAt" | "updatedAt"> & { id?: string }): Promise<EmailContact> {
    const list = await this.getEmails();
    const id = e.id || "e-" + Math.random().toString(36).substring(2, 9);
    const existing = list.find((x) => x.id === id);
    const normalizedEmail = String(e.email || existing?.email || "").trim().toLowerCase();
    const derivedDomain = normalizedEmail.includes("@") ? normalizedEmail.split("@")[1] : e.domain || "example.com";

    const fresh: EmailContact = {
      ...existing,
      ...e,
      id,
      userId: e.userId || existing?.userId || DEFAULT_SUPABASE_USER_ID,
      email: normalizedEmail,
      domain: e.domain || existing?.domain || derivedDomain,
      category: e.category || existing?.category || CategoryType.OTHER,
      tags: Array.isArray(e.tags) ? e.tags : existing?.tags || [],
      priority: e.priority || existing?.priority || PriorityType.MEDIUM,
      favorite: typeof e.favorite === "boolean" ? e.favorite : Boolean(existing?.favorite),
      communicationCount: typeof e.communicationCount === "number" ? e.communicationCount : existing?.communicationCount || 0,
      verified: typeof e.verified === "boolean" ? e.verified : Boolean(existing?.verified),
      isDisposable: typeof e.isDisposable === "boolean" ? e.isDisposable : Boolean(existing?.isDisposable),
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    } as EmailContact;

    if (existing) {
      const idx = list.findIndex((x) => x.id === id);
      list[idx] = fresh;
    } else {
      list.unshift(fresh);
    }

    localStorage.setItem("sm_emails", JSON.stringify(list));
    return fresh;
  }

  static async saveFolder(f: Omit<Folder, "id" | "createdAt"> & { id?: string; createdAt?: string }): Promise<Folder> {
    const list = await this.getFolders();
    const id = f.id || "f-" + Math.random().toString(36).substring(2, 9);
    const existingIdx = list.findIndex((x) => x.id === id);
    const existing = existingIdx !== -1 ? list[existingIdx] : undefined;

    const fresh: Folder = {
      ...existing,
      ...f,
      id,
      userId: f.userId || existing?.userId || DEFAULT_SUPABASE_USER_ID,
      parentId: f.parentId ?? existing?.parentId ?? null,
      type: f.type === "bookmark" || f.type === "email" || f.type === "all" ? f.type : existing?.type || "all",
      createdAt: f.createdAt || existing?.createdAt || new Date().toISOString()
    };

    if (existingIdx !== -1) {
      list[existingIdx] = fresh;
    } else {
      list.push(fresh);
    }
    localStorage.setItem("sm_folders", JSON.stringify(list));
    return fresh;
  }

  static async saveTag(t: Omit<Tag, "id"> & { id?: string }): Promise<Tag> {
    const list = await this.getTags();
    const id = t.id || "t-" + Math.random().toString(36).substring(2, 9);
    const existingIdx = list.findIndex((x) => x.id === id);
    const existing = existingIdx !== -1 ? list[existingIdx] : undefined;

    const fresh: Tag = {
      ...existing,
      ...t,
      id,
      userId: t.userId || existing?.userId || DEFAULT_SUPABASE_USER_ID,
      color: t.color || existing?.color || "#6366f1"
    };

    if (existingIdx !== -1) {
      list[existingIdx] = fresh;
    } else {
      list.push(fresh);
    }
    localStorage.setItem("sm_tags", JSON.stringify(list));
    return fresh;
  }

  // --- SOFT & BATCH DELETE MECHANISMS ---
  static async deleteBookmark(id: string, permanent: boolean = false): Promise<void> {
    const list = await this.getBookmarks();
    const target = list.find((x) => x.id === id);
    if (target) {
      if (!permanent) {
        const trash = safeParseArray<Bookmark>(localStorage.getItem("sm_trash_bookmarks")) || [];
        if (!trash.some((x) => x.id === target.id)) {
          trash.push(target);
          localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash));
        }
      }
      localStorage.setItem("sm_bookmarks", JSON.stringify(list.filter((x) => x.id !== id)));
    }
  }

  static async deleteBookmarksBatch(ids: string[], permanent: boolean = false): Promise<number> {
    if (!ids || ids.length === 0) return 0;
    const idSet = new Set(ids);
    const list = await this.getBookmarks();
    const toRemove = list.filter((x) => idSet.has(x.id));
    if (toRemove.length === 0) return 0;

    if (!permanent) {
      const trash = safeParseArray<Bookmark>(localStorage.getItem("sm_trash_bookmarks")) || [];
      const trashIds = new Set(trash.map((x) => x.id));
      for (const item of toRemove) {
        if (!trashIds.has(item.id)) {
          trash.push(item);
          trashIds.add(item.id);
        }
      }
      localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash));
    }

    const remaining = list.filter((x) => !idSet.has(x.id));
    localStorage.setItem("sm_bookmarks", JSON.stringify(remaining));
    return toRemove.length;
  }

  static async deleteEmail(id: string): Promise<void> {
    const list = await this.getEmails();
    const trash = safeParseArray<EmailContact>(localStorage.getItem("sm_trash_emails")) || [];
    const target = list.find((x) => x.id === id);
    if (target) {
      if (!trash.some((x) => x.id === target.id)) {
        trash.push(target);
        localStorage.setItem("sm_trash_emails", JSON.stringify(trash));
      }
      localStorage.setItem("sm_emails", JSON.stringify(list.filter((x) => x.id !== id)));
    }
  }

  static async deleteFolder(id: string): Promise<void> {
    const list = await this.getFolders();
    localStorage.setItem("sm_folders", JSON.stringify(list.filter((x) => x.id !== id)));
    // Clean up folderId references so no orphaned filter bindings remain
    const bList = await this.getBookmarks();
    const nextB = bList.map((b) => (b.folderId === id ? { ...b, folderId: undefined } : b));
    localStorage.setItem("sm_bookmarks", JSON.stringify(nextB));
    const eList = await this.getEmails();
    const nextE = eList.map((e) => (e.folderId === id ? { ...e, folderId: undefined } : e));
    localStorage.setItem("sm_emails", JSON.stringify(nextE));
  }

  static async deleteTag(id: string): Promise<void> {
    const list = await this.getTags();
    localStorage.setItem("sm_tags", JSON.stringify(list.filter((x) => x.id !== id)));
  }

  // --- RECONSTRUCTION RESTORE ---
  static async getTrash(): Promise<{ bookmarks: Bookmark[]; emails: EmailContact[] }> {
    const rawBookmarks = safeParseArray<Bookmark>(localStorage.getItem("sm_trash_bookmarks")) || [];
    const bookmarks = rawBookmarks.filter(
      (b) => b?.id !== "seed-b-3" && b?.url !== "https://broken-link-example-dead.local"
    );
    if (bookmarks.length !== rawBookmarks.length) {
      localStorage.setItem("sm_trash_bookmarks", JSON.stringify(bookmarks));
    }
    const emails = safeParseArray<EmailContact>(localStorage.getItem("sm_trash_emails")) || [];
    return { bookmarks, emails };
  }

  static async restoreBookmark(id: string): Promise<void> {
    const trash = safeParseArray<Bookmark>(localStorage.getItem("sm_trash_bookmarks")) || [];
    const list = await this.getBookmarks();
    const target = trash.find((x) => x.id === id);
    if (target) {
      list.push(target);
      localStorage.setItem("sm_bookmarks", JSON.stringify(list));
      localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash.filter((x) => x.id !== id)));
    }
  }

  static async restoreEmail(id: string): Promise<void> {
    const trash = safeParseArray<EmailContact>(localStorage.getItem("sm_trash_emails")) || [];
    const list = await this.getEmails();
    const target = trash.find((x) => x.id === id);
    if (target) {
      list.push(target);
      localStorage.setItem("sm_emails", JSON.stringify(list));
      localStorage.setItem("sm_trash_emails", JSON.stringify(trash.filter((x) => x.id !== id)));
    }
  }

  static async permDeleteBookmark(id: string): Promise<void> {
    const trash = safeParseArray<Bookmark>(localStorage.getItem("sm_trash_bookmarks")) || [];
    localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash.filter((x) => x.id !== id)));
  }

  static async permDeleteEmail(id: string): Promise<void> {
    const trash = safeParseArray<EmailContact>(localStorage.getItem("sm_trash_emails")) || [];
    localStorage.setItem("sm_trash_emails", JSON.stringify(trash.filter((x) => x.id !== id)));
  }

  static async clearAllTrash(): Promise<void> {
    localStorage.removeItem("sm_trash_bookmarks");
    localStorage.removeItem("sm_trash_emails");
  }

  // --- CHAT LOG PERSISTENCE ---
  static getChatMessages(): Promise<ChatMessage[]> {
    return new Promise((resolve) => {
      resolve(safeParseArray<ChatMessage>(localStorage.getItem("sm_chat_logs")) || []);
    });
  }

  static async addChatMessage(role: "user" | "assistant", content: string): Promise<ChatMessage> {
    const list = await this.getChatMessages();
    const fresh: ChatMessage = {
      id: "msg-" + Math.random().toString(36).substring(2, 9),
      role,
      content,
      createdAt: new Date().toISOString()
    };
    list.push(fresh);
    localStorage.setItem("sm_chat_logs", JSON.stringify(list));
    return fresh;
  }

  static async clearChatMessages(): Promise<void> {
    localStorage.removeItem("sm_chat_logs");
  }

  // --- API TOKENS VAULT ---
  static getTokens(): Promise<ApiToken[]> {
    return new Promise((resolve) => {
      const list = safeParseArray<ApiToken>(localStorage.getItem("sm_api_tokens")) || [];
      syncActiveGroqTokenCache(list);
      resolve(list);
    });
  }

  static async saveToken(
    t: Omit<ApiToken, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ): Promise<ApiToken> {
    const list = await this.getTokens();
    const id = t.id || "tok-" + Math.random().toString(36).substring(2, 10);
    const existing = list.find((x) => x.id === id);

    let updatedList = list;
    const isAiProvider = AI_CHAT_PROVIDERS.has(String(t.provider || "").toLowerCase());
    if (isAiProvider && t.isActive) {
      updatedList = list.map((item) =>
        AI_CHAT_PROVIDERS.has(String(item.provider || "").toLowerCase()) && item.id !== id
          ? { ...item, isActive: false }
          : item
      );
    }

    const fresh: ApiToken = {
      ...existing,
      ...t,
      id,
      userId: t.userId || existing?.userId || DEFAULT_SUPABASE_USER_ID,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const idx = updatedList.findIndex((x) => x.id === id);
    if (idx !== -1) {
      updatedList[idx] = fresh;
    } else {
      updatedList.unshift(fresh);
    }

    localStorage.setItem("sm_api_tokens", JSON.stringify(updatedList));
    syncActiveGroqTokenCache(updatedList);
    return fresh;
  }

  static async deleteToken(id: string): Promise<void> {
    const list = await this.getTokens();
    const filtered = list.filter((x) => x.id !== id);
    localStorage.setItem("sm_api_tokens", JSON.stringify(filtered));
    syncActiveGroqTokenCache(filtered);
  }
}
