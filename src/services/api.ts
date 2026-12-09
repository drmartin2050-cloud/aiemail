/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Bookmark, EmailContact, CategoryType, Folder, Tag, AIPrompt, ApiToken } from "../types";
import { trackedFetch } from "./telemetry";
import { normalizeHttpUrl, buildFaviconForUrl } from "./db";
import { getEffectiveSystemPrompt } from "./promptRegistry";
import {
  LOCAL_BUILTIN_MODEL_ID,
  analyzeUrlLocally,
  naturalSearchLocally,
  fixBrokenUrlLocally,
  translateTextLocally,
  runLocalChat
} from "./localAiEngine";

const GROQ_CHAT_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODELS_URL = "https://api.groq.com/openai/v1/models";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const FAST_GROQ_MODEL = "openai/gpt-oss-20b";
const GROQ_FREE_FALLBACK_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "allam-2-7b"
];

const VALID_CATEGORIES = new Set<string>(["WORK", "STUDY", "TECH", "ENTERTAINMENT", "OTHER"]);

export function getDomain(url: string): string {
  try {
    const u = new URL(normalizeHttpUrl(url));
    return u.hostname.replace(/^www\./, "");
  } catch {
    return "example.com";
  }
}

export interface EmailVerificationResult {
  valid: boolean;
  hasMx: boolean;
  mxRecords: { exchange: string; priority: number }[];
  isDisposable: boolean;
  domain: string;
  company: string;
  nameHeuristic?: string;
}

export interface ChatWorkspaceContext {
  folders?: Folder[];
  tags?: Tag[];
  prompts?: AIPrompt[];
  tokens?: ApiToken[];
}

function getActiveGroqToken(): string {
  try {
    const token = localStorage.getItem("sm_active_groq_token")?.trim() || "";
    return token && token !== "MY_GROQ_API_KEY" ? token : "";
  } catch {
    return "";
  }
}

function getActiveGroqModel(): string {
  try {
    return localStorage.getItem("sm_active_groq_model")?.trim() || "";
  } catch {
    return "";
  }
}

function getAiHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const activeGroq = getActiveGroqToken();
  if (activeGroq) {
    headers["x-groq-api-key"] = activeGroq;
  }
  const activeModel = getActiveGroqModel();
  if (activeModel) {
    headers["x-groq-model"] = activeModel;
  }
  return headers;
}

function normalizeCategory(raw: unknown): CategoryType {
  const upper = String(raw || "").trim().toUpperCase();
  if (VALID_CATEGORIES.has(upper)) {
    return upper as CategoryType;
  }
  if (upper === "PERSONAL" || upper === "NEWSLETTER" || upper === "COMMERCE" || upper === "SUPPORT") {
    return CategoryType.WORK;
  }
  return CategoryType.OTHER;
}

function isNonChatGroqModel(modelId: string): boolean {
  const lower = modelId.toLowerCase();
  return (
    lower.includes("whisper") ||
    lower.includes("guard") ||
    lower.includes("safeguard") ||
    lower.includes("tts") ||
    lower.includes("playai") ||
    lower.includes("orpheus") ||
    lower.includes("llama-3.3-70b-versatile")
  );
}

function resolveClientGroqModel(modelInput?: string): string {
  const raw = String(modelInput || "").trim();
  const m = raw.toLowerCase();
  const savedHeader = getActiveGroqModel();

  if (!m || m === "auto" || m === "groq-70b" || m === "gpt-oss-120b" || m === "groq-120b") {
    if (savedHeader && !isNonChatGroqModel(savedHeader)) return savedHeader;
    return DEFAULT_GROQ_MODEL;
  }
  if (m === "gpt-oss-20b" || m === "groq-20b" || m === "concise" || m === "gemini-concise") {
    return FAST_GROQ_MODEL;
  }
  if (m === "groq-8b" || m === "llama-3.1-8b" || m === "llama-3.1-8b-instant") {
    return "llama-3.1-8b-instant";
  }
  if (m === "llama-4-scout" || m === "meta-llama/llama-4-scout-17b-16e-instruct") {
    return "meta-llama/llama-4-scout-17b-16e-instruct";
  }
  if (m === "qwen3" || m === "qwen/qwen3.8-27b") {
    return "qwen/qwen3.8-27b";
  }
  if (m === "qwen3-32b" || m === "qwen/qwen3-32b") {
    return "qwen/qwen3-32b";
  }
  if (!isNonChatGroqModel(raw)) return raw;
  return DEFAULT_GROQ_MODEL;
}

function extractJsonObject(raw: string): any {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Invalid JSON returned by Groq model");
  }
}

async function postBackendOrDetectStatic<T>(
  endpoint: string,
  body: Record<string, any>,
  category: "ai" | "audit" = "ai"
): Promise<{ mode: "backend"; data: T } | { mode: "static-host" }> {
  try {
    const response = await trackedFetch(
      endpoint,
      {
        method: "POST",
        headers: getAiHeaders(),
        body: JSON.stringify(body)
      },
      category
    );

    const contentType = response.headers.get("content-type") || "";
    const isJson = contentType.includes("application/json");

    if (!isJson && (response.status === 404 || response.status === 405 || response.ok)) {
      return { mode: "static-host" };
    }
    if (response.status === 404 || response.status === 405) {
      return { mode: "static-host" };
    }

    const data = await response.json().catch(() => null);
    if (!data) {
      return { mode: "static-host" };
    }
    if (!response.ok) {
      throw new Error(data?.error || `Request failed (${response.status})`);
    }
    return { mode: "backend", data: data as T };
  } catch (err: any) {
    if (err instanceof TypeError || String(err?.message || "").includes("Failed to fetch")) {
      return { mode: "static-host" };
    }
    throw err;
  }
}

async function callDirectGroq(opts: {
  model?: string;
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ content: string; modelUsed: string }> {
  const apiKey = getActiveGroqToken();
  if (!apiKey) {
    throw new Error(
      "الخادم الخلفي (/api/ai) غير متاح أو بدون مفتاح، ولا يوجد مفتاح Groq نشط في خزنة التوكينات."
    );
  }

  const primary = resolveClientGroqModel(opts.model);
  const queue: string[] = [primary];
  for (const fb of GROQ_FREE_FALLBACK_MODELS) {
    if (!queue.includes(fb)) queue.push(fb);
  }

  let lastError: any = null;

  for (const candidate of queue) {
    try {
      const payload: Record<string, any> = {
        model: candidate,
        messages: opts.messages,
        temperature: opts.temperature ?? 0.25,
        max_tokens: opts.maxTokens ?? 1500
      };
      if (opts.jsonMode) {
        payload.response_format = { type: "json_object" };
      }

      const resp = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });

      const data: any = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg = data?.error?.message || data?.message || `Groq HTTP ${resp.status}`;
        if (resp.status === 401 || msg.toLowerCase().includes("invalid api key")) {
          throw new Error(msg);
        }
        if (
          opts.jsonMode &&
          resp.status === 400 &&
          (msg.toLowerCase().includes("response_format") || msg.toLowerCase().includes("json"))
        ) {
          const retry = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${apiKey}`,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              model: candidate,
              messages: opts.messages,
              temperature: opts.temperature ?? 0.25,
              max_tokens: opts.maxTokens ?? 1500
            })
          });
          const retryData: any = await retry.json().catch(() => ({}));
          if (retry.ok) {
            return {
              content: String(retryData?.choices?.[0]?.message?.content || ""),
              modelUsed: candidate
            };
          }
        }
        lastError = new Error(msg);
        continue;
      }

      return {
        content: String(data?.choices?.[0]?.message?.content || ""),
        modelUsed: candidate
      };
    } catch (err: any) {
      lastError = err;
      if (String(err?.message || "").toLowerCase().includes("invalid api key")) {
        throw err;
      }
    }
  }

  throw lastError || new Error("Groq API call failed across all fallback models");
}

function isLocalBuiltinPreferred(explicitModel?: string): boolean {
  const m = String(explicitModel || "").trim().toLowerCase();
  if (m === LOCAL_BUILTIN_MODEL_ID || m === "local") return true;
  if (!explicitModel) {
    try {
      const pref = (localStorage.getItem("sm_preferred_ai_model") || "").trim().toLowerCase();
      return pref === LOCAL_BUILTIN_MODEL_ID || pref === "local";
    } catch {
      return false;
    }
  }
  return false;
}

export class AIService {
  static async checkServerAiHealth(): Promise<{
    backendAvailable: boolean;
    groqConfigured: boolean;
    serverEnvConfigured: boolean;
    hasClientKey: boolean;
  }> {
    const hasClientKey = Boolean(getActiveGroqToken());
    try {
      const resp = await trackedFetch("/api/health", { method: "GET", headers: getAiHeaders() }, "ai");
      const contentType = resp.headers.get("content-type") || "";
      if (resp.ok && contentType.includes("application/json")) {
        const data: any = await resp.json().catch(() => ({}));
        return {
          backendAvailable: true,
          groqConfigured: Boolean(data?.groqConfigured),
          serverEnvConfigured: Boolean(data?.serverEnvConfigured),
          hasClientKey
        };
      }
    } catch {
      // Static host or offline
    }
    return {
      backendAvailable: false,
      groqConfigured: hasClientKey,
      serverEnvConfigured: false,
      hasClientKey
    };
  }

  static saveInlineGroqKey(apiKey: string): void {
    const clean = apiKey.trim();
    if (!clean) {
      localStorage.removeItem("sm_active_groq_token");
    } else {
      localStorage.setItem("sm_active_groq_token", clean);
    }
  }

  static getSavedInlineGroqKey(): string {
    return getActiveGroqToken();
  }

  static async analyzeUrl(
    rawUrl: string,
    language: string = "ar"
  ): Promise<{ title: string; description: string; category: CategoryType; tags: string[]; faviconUrl: string }> {
    const url = normalizeHttpUrl(rawUrl);
    if (!url) {
      return analyzeUrlLocally(rawUrl, language);
    }

    if (isLocalBuiltinPreferred()) {
      return analyzeUrlLocally(url, language);
    }

    const customSystem = getEffectiveSystemPrompt("url_analyzer");

    try {
      const res = await postBackendOrDetectStatic<{
        title: string;
        description: string;
        category: CategoryType;
        tags: string[];
        faviconUrl: string;
      }>("/api/ai/analyze-url", { url, language, systemPromptOverride: customSystem });

      if (res.mode === "backend") {
        return {
          ...res.data,
          faviconUrl: res.data.faviconUrl || buildFaviconForUrl(url) || ""
        };
      }

      const host = getDomain(url);
      const prompt = `Analyze this URL address: "${url}".
Reply in ${language === "ar" ? "Arabic" : "English"}.
Return ONLY raw JSON.`;

      const { content } = await callDirectGroq({
        jsonMode: true,
        messages: [
          { role: "system", content: customSystem },
          { role: "user", content: prompt }
        ]
      });
      const parsed = extractJsonObject(content || "{}");
      return {
        title: parsed.title || `${host} Bookmark`,
        description: parsed.description || "Synthesized bookmark link summary.",
        category: normalizeCategory(parsed.category),
        tags: Array.isArray(parsed.tags) ? parsed.tags : ["web"],
        faviconUrl: buildFaviconForUrl(url) || `https://www.google.com/s2/favicons?domain=${host}&sz=128`
      };
    } catch {
      return analyzeUrlLocally(url, language);
    }
  }

  static async verifyEmail(email: string): Promise<EmailVerificationResult> {
    const response = await trackedFetch(
      "/api/ai/verify-email",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      },
      "audit"
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Email verification failed (${response.status})`);
    }
    return data;
  }

  static async naturalSearch(
    query: string,
    bookmarks: Bookmark[],
    emails: EmailContact[],
    language: string = "ar"
  ): Promise<{ bookmarkIds: string[]; emailIds: string[] }> {
    if (isLocalBuiltinPreferred()) {
      return naturalSearchLocally(query, bookmarks, emails);
    }

    const customSystem = getEffectiveSystemPrompt("natural_search");

    try {
      const res = await postBackendOrDetectStatic<{ bookmarkIds: string[]; emailIds: string[] }>(
        "/api/ai/natural-search",
        { query, bookmarks, emails, language, systemPromptOverride: customSystem }
      );

      if (res.mode === "backend") {
        return {
          bookmarkIds: Array.isArray(res.data.bookmarkIds) ? res.data.bookmarkIds : [],
          emailIds: Array.isArray(res.data.emailIds) ? res.data.emailIds : []
        };
      }

      const prompt = `Query: "${query}".
- BOOKMARKS: ${JSON.stringify(bookmarks.map((b) => ({ id: b.id, title: b.title, desc: b.description, url: b.url, cat: b.category, tags: b.tags, favorite: b.favorite })))}
- EMAILS: ${JSON.stringify(emails.map((e) => ({ id: e.id, name: e.name, email: e.email, comp: e.company, tags: e.tags, favorite: e.favorite })))}`;

      const { content } = await callDirectGroq({
        model: FAST_GROQ_MODEL,
        jsonMode: true,
        messages: [
          { role: "system", content: customSystem },
          { role: "user", content: prompt }
        ]
      });
      const parsed = extractJsonObject(content || "{}");
      return {
        bookmarkIds: Array.isArray(parsed.bookmarkIds) ? parsed.bookmarkIds : [],
        emailIds: Array.isArray(parsed.emailIds) ? parsed.emailIds : []
      };
    } catch {
      return naturalSearchLocally(query, bookmarks, emails);
    }
  }

  static async sendChatMessage(
    messages: { role: string; content: string }[],
    bookmarks: Bookmark[],
    emails: EmailContact[],
    language: string = "ar",
    model: string = "auto",
    context: ChatWorkspaceContext = {}
  ): Promise<{ text: string; action?: string; payload?: any; modelUsed?: string }> {
    if (isLocalBuiltinPreferred(model)) {
      return runLocalChat(messages, bookmarks, emails, language, context);
    }

    const customSystem = getEffectiveSystemPrompt("assistant_master");
    // Strip actual token secrets before passing workspace context to external LLMs
    const safeTokenSummaries = (context.tokens || []).map((tk) => ({
      id: tk.id,
      name: tk.name,
      provider: tk.provider,
      environment: tk.environment,
      isActive: tk.isActive
    }));
    const folderSummaries = (context.folders || []).map((f) => ({
      id: f.id,
      name: f.name,
      type: f.type
    }));
    const tagSummaries = (context.tags || []).map((tg) => ({
      id: tg.id,
      name: tg.name,
      color: tg.color
    }));
    const promptSummaries = (context.prompts || []).map((p) => ({
      id: p.id,
      titleAr: p.titleAr,
      titleEn: p.titleEn,
      targetProvider: p.targetProvider
    }));

    try {
      const res = await postBackendOrDetectStatic<{
        text: string;
        action?: string;
        payload?: any;
        modelUsed?: string;
      }>("/api/ai/chat", {
        messages,
        bookmarks,
        emails,
        folders: folderSummaries,
        tags: tagSummaries,
        prompts: promptSummaries,
        tokens: safeTokenSummaries,
        language,
        model,
        systemPromptOverride: customSystem
      });

      if (res.mode === "backend") {
        return res.data;
      }

      const bSummary = bookmarks
        .map((b) => `- ${b.title || "Untitled"}: URL: ${b.url}, Cat: ${b.category}, FolderId: ${b.folderId || "none"}, Tags: ${(b.tags || []).join(",")}, Fav: ${b.favorite}, Broken: ${Boolean(b.isBroken)}, ID: ${b.id}`)
        .join("\n");
      const eSummary = emails
        .map((e) => `- ${e.name || "NoName"}: Mail: ${e.email}, Comp: ${e.company || "None"}, FolderId: ${e.folderId || "none"}, Priority: ${e.priority}, ID: ${e.id}`)
        .join("\n");
      const fSummary = folderSummaries
        .map((f) => `- Folder "${f.name}" (ID: ${f.id}, Type: ${f.type})`)
        .join("\n");

      const systemInstruction = `${customSystem}
Primary user language: ${language === "ar" ? "Arabic (العربية)" : "English"}.
BOOKMARKS:\n${bSummary || "None"}
EMAILS:\n${eSummary || "None"}
FOLDERS:\n${fSummary || "None"}
TAGS: ${JSON.stringify(tagSummaries)}
PROMPTS: ${JSON.stringify(promptSummaries)}
TOKENS: ${JSON.stringify(safeTokenSummaries)}
Always return STRICT valid JSON.`;

      const { content, modelUsed } = await callDirectGroq({
        model,
        jsonMode: true,
        messages: [
          { role: "system", content: systemInstruction },
          ...messages.map((m) => ({
            role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
            content: String(m.content || "")
          }))
        ]
      });

      let parsed: any = {};
      try {
        parsed = extractJsonObject(content);
      } catch {
        parsed = { text: content, action: "none", payload: null };
      }
      return {
        text: parsed.text || (language === "ar" ? "تمت العملية بنجاح." : "Completed."),
        action: parsed.action || "none",
        payload: parsed.payload || null,
        modelUsed
      };
    } catch {
      // Seamless automatic fallback to Built-in Local Engine if external AI key is absent or network fails
      return runLocalChat(messages, bookmarks, emails, language, context);
    }
  }

  static async fixBrokenUrl(
    url: string,
    title: string,
    language: string = "ar"
  ): Promise<{ diagnosis: string; suggestions: { url: string; label: string }[] }> {
    if (isLocalBuiltinPreferred()) {
      return fixBrokenUrlLocally(url, title, language);
    }

    const customSystem = getEffectiveSystemPrompt("broken_link_fixer");

    try {
      const res = await postBackendOrDetectStatic<{
        diagnosis: string;
        suggestions: { url: string; label: string }[];
      }>("/api/ai/fix-broken-url", { url, title, language, systemPromptOverride: customSystem });

      if (res.mode === "backend") {
        return res.data;
      }

      const isAr = language === "ar";
      const prompt = `Broken URL: "${url}", Title: "${title}". Reply in ${isAr ? "Arabic" : "English"}.`;

      const { content } = await callDirectGroq({
        model: FAST_GROQ_MODEL,
        jsonMode: true,
        messages: [
          { role: "system", content: customSystem },
          { role: "user", content: prompt }
        ]
      });
      const parsed = extractJsonObject(content || "{}");
      return {
        diagnosis: String(parsed.diagnosis || ""),
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : []
      };
    } catch {
      return fixBrokenUrlLocally(url, title, language);
    }
  }

  static async translateText(text: string): Promise<string> {
    if (isLocalBuiltinPreferred()) {
      return translateTextLocally(text);
    }

    const customSystem = getEffectiveSystemPrompt("prompt_translator");

    try {
      const res = await postBackendOrDetectStatic<{ translatedText: string }>("/api/ai/translate", {
        text,
        systemPromptOverride: customSystem
      });
      if (res.mode === "backend") {
        return res.data.translatedText || "";
      }

      const { content } = await callDirectGroq({
        model: FAST_GROQ_MODEL,
        jsonMode: false,
        messages: [
          { role: "system", content: customSystem },
          { role: "user", content: text }
        ]
      });
      return content.trim();
    } catch {
      return translateTextLocally(text);
    }
  }

  static async verifyApiToken(payload: {
    provider: string;
    tokenValue: string;
    baseUrl?: string;
  }): Promise<{ valid: boolean; status: number | null; detail: string; checkedAt?: string }> {
    try {
      const response = await trackedFetch(
        "/api/tokens/verify",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        },
        "audit"
      );
      const ct = response.headers.get("content-type") || "";
      if (ct.includes("application/json")) {
        const data = await response.json().catch(() => ({}));
        return {
          valid: Boolean(data?.valid),
          status: typeof data?.status === "number" ? data.status : null,
          detail: data?.detail || (response.ok ? "OK" : `HTTP ${response.status}`),
          checkedAt: data?.checkedAt
        };
      }
    } catch {
      // Fallback to direct Groq check below
    }

    if (payload.provider === "groq" && payload.tokenValue.trim()) {
      try {
        const resp = await fetch(GROQ_MODELS_URL, {
          headers: { Authorization: `Bearer ${payload.tokenValue.trim()}`, Accept: "application/json" }
        });
        const data: any = await resp.json().catch(() => ({}));
        if (resp.ok) {
          const count = Array.isArray(data?.data) ? data.data.length : undefined;
          return {
            valid: true,
            status: resp.status,
            detail: count !== undefined ? `Verified (${count} models accessible)` : "Verified & Active",
            checkedAt: new Date().toISOString()
          };
        }
        return {
          valid: false,
          status: resp.status,
          detail: data?.error?.message || `HTTP ${resp.status}`,
          checkedAt: new Date().toISOString()
        };
      } catch (err: any) {
        return {
          valid: false,
          status: null,
          detail: err?.message || "Verification failed",
          checkedAt: new Date().toISOString()
        };
      }
    }

    return {
      valid: false,
      status: null,
      detail: "Backend verification endpoint unavailable on static host",
      checkedAt: new Date().toISOString()
    };
  }

  static async fetchGroqModels(customApiKey?: string): Promise<{ live: boolean; defaultModel: string; models: string[] }> {
    const headers = getAiHeaders();
    if (customApiKey?.trim()) {
      headers["x-groq-api-key"] = customApiKey.trim();
    }
    try {
      const response = await trackedFetch("/api/ai/models", { method: "GET", headers }, "ai");
      const contentType = response.headers.get("content-type") || "";
      if (response.ok && contentType.includes("application/json")) {
        const data = await response.json().catch(() => ({}));
        return {
          live: Boolean(data?.live),
          defaultModel: String(data?.defaultModel || DEFAULT_GROQ_MODEL),
          models: Array.isArray(data?.models) ? data.models : GROQ_FREE_FALLBACK_MODELS
        };
      }
    } catch {
      // Fall through to direct Groq model query
    }

    const apiKey = customApiKey?.trim() || getActiveGroqToken();
    if (apiKey) {
      try {
        const resp = await fetch(GROQ_MODELS_URL, {
          headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }
        });
        if (resp.ok) {
          const payload: any = await resp.json().catch(() => ({}));
          const liveModels = Array.isArray(payload?.data)
            ? payload.data
                .map((x: any) => String(x?.id || "").trim())
                .filter((id: string) => Boolean(id) && !isNonChatGroqModel(id))
            : [];
          if (liveModels.length > 0) {
            return { live: true, defaultModel: DEFAULT_GROQ_MODEL, models: liveModels };
          }
        }
      } catch {
        // Ignore network errors
      }
    }

    return {
      live: false,
      defaultModel: DEFAULT_GROQ_MODEL,
      models: GROQ_FREE_FALLBACK_MODELS
    };
  }
}
