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

export interface UniversalAiPreset {
  label: string;
  baseUrl: string;
  defaultModel: string;
  freeModels: string[];
  keysUrl: string;
}

export const UNIVERSAL_AI_PRESETS: Record<string, UniversalAiPreset> = {
  groq: {
    label: "Groq Cloud AI (Free)",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: DEFAULT_GROQ_MODEL,
    freeModels: GROQ_FREE_FALLBACK_MODELS,
    keysUrl: "https://console.groq.com/keys"
  },
  openrouter: {
    label: "OpenRouter (:free Models)",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "meta-llama/llama-3.3-70b-instruct:free",
    freeModels: [
      "meta-llama/llama-3.3-70b-instruct:free",
      "google/gemma-3-27b-it:free",
      "qwen/qwen3-coder:free",
      "deepseek/deepseek-r1-0528:free"
    ],
    keysUrl: "https://openrouter.ai/keys"
  },
  huggingface: {
    label: "Hugging Face Inference (Free)",
    baseUrl: "https://router.huggingface.co/v1",
    defaultModel: "Qwen/Qwen2.5-72B-Instruct",
    freeModels: [
      "Qwen/Qwen2.5-72B-Instruct",
      "meta-llama/Llama-3.3-70B-Instruct",
      "mistralai/Mistral-7B-Instruct-v0.3"
    ],
    keysUrl: "https://huggingface.co/settings/tokens"
  },
  github: {
    label: "GitHub Models (Free Tier)",
    baseUrl: "https://models.inference.ai.azure.com",
    defaultModel: "gpt-4o-mini",
    freeModels: ["gpt-4o-mini", "gpt-4o", "Meta-Llama-3.1-70B-Instruct", "Mistral-small"],
    keysUrl: "https://github.com/settings/tokens"
  },
  cerebras: {
    label: "Cerebras Cloud (Free Tier)",
    baseUrl: "https://api.cerebras.ai/v1",
    defaultModel: "llama-3.3-70b",
    freeModels: ["llama-3.3-70b", "llama3.1-8b", "qwen-3-32b"],
    keysUrl: "https://cloud.cerebras.ai/"
  },
  sambanova: {
    label: "SambaNova Cloud (Free Tier)",
    baseUrl: "https://api.sambanova.ai/v1",
    defaultModel: "Meta-Llama-3.3-70B-Instruct",
    freeModels: ["Meta-Llama-3.3-70B-Instruct", "DeepSeek-R1-Distill-Llama-70B", "Qwen2.5-72B-Instruct"],
    keysUrl: "https://cloud.sambanova.ai/apis"
  },
  mistral: {
    label: "Mistral AI (Free Tier)",
    baseUrl: "https://api.mistral.ai/v1",
    defaultModel: "mistral-small-latest",
    freeModels: ["mistral-small-latest", "open-mistral-nemo"],
    keysUrl: "https://console.mistral.ai/api-keys/"
  },
  together: {
    label: "Together AI (Free Models)",
    baseUrl: "https://api.together.xyz/v1",
    defaultModel: "meta-llama/Llama-3.3-70B-Instruct-Turbo-Free",
    freeModels: [
      "meta-llama/Llama-3.3-70B-Instruct-Turbo-Free",
      "deepseek-ai/DeepSeek-R1-Distill-Llama-70B-free"
    ],
    keysUrl: "https://api.together.xyz/settings/api-keys"
  },
  deepseek: {
    label: "DeepSeek API",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
    freeModels: ["deepseek-chat", "deepseek-reasoner"],
    keysUrl: "https://platform.deepseek.com/api_keys"
  },
  cohere: {
    label: "Cohere (Free Trial)",
    baseUrl: "https://api.cohere.ai/compatibility/v1",
    defaultModel: "command-r-plus",
    freeModels: ["command-r-plus", "command-r"],
    keysUrl: "https://dashboard.cohere.com/api-keys"
  },
  openai: {
    label: "OpenAI API",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    freeModels: ["gpt-4o-mini", "gpt-4o"],
    keysUrl: "https://platform.openai.com/api-keys"
  },
  anthropic: {
    label: "Anthropic Claude",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-3-5-haiku-latest",
    freeModels: ["claude-3-5-haiku-latest", "claude-3-5-sonnet-latest"],
    keysUrl: "https://console.anthropic.com/settings/keys"
  },
  custom: {
    label: "Custom OpenAI-Compatible API",
    baseUrl: "",
    defaultModel: "gpt-4o-mini",
    freeModels: [],
    keysUrl: ""
  }
};

export function inferClientProviderFromKey(rawKey: string): string {
  const k = rawKey.trim();
  if (k.startsWith("gsk_")) return "groq";
  if (k.startsWith("sk-or-")) return "openrouter";
  if (k.startsWith("hf_")) return "huggingface";
  if (k.startsWith("github_pat_") || k.startsWith("ghp_")) return "github";
  if (k.startsWith("csk-")) return "cerebras";
  if (k.startsWith("sk-ant-")) return "anthropic";
  if (k.startsWith("sk-")) return "openai";
  return "custom";
}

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

export interface ChatAttachment {
  name: string;
  mimeType: string;
  size: number;
  dataBase64?: string;
  textContent?: string;
}

export interface WebImageResult {
  title: string;
  imageUrl: string;
  thumbnailUrl: string;
  pageUrl: string;
  source: string;
  width?: number;
  height?: number;
}

export interface WebSearchResult {
  answer: string;
  sources: { title: string; url: string }[];
  provider: string;
}

export interface GeneratedImageResult {
  imageDataUrl: string;
  mimeType: string;
  promptUsed: string;
  provider: string;
}

export interface DownloadFilePayload {
  filename: string;
  content: string;
  mimeType: string;
}

export interface ChatWorkspaceContext {
  folders?: Folder[];
  tags?: Tag[];
  prompts?: AIPrompt[];
  tokens?: ApiToken[];
  ssoEmails?: string[];
  attachments?: ChatAttachment[];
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

export function getActiveUniversalAiConfig(): {
  provider: string;
  apiKey: string;
  baseUrl: string;
  model: string;
} {
  try {
    const uToken = localStorage.getItem("sm_active_ai_token")?.trim() || "";
    const uProvider = (localStorage.getItem("sm_active_ai_provider") || "").trim().toLowerCase();
    const uBase = (localStorage.getItem("sm_active_ai_base_url") || "").trim();
    const uModel = (localStorage.getItem("sm_active_ai_model") || "").trim();
    if (uToken && uToken !== "MY_GROQ_API_KEY") {
      const provider = uProvider || inferClientProviderFromKey(uToken);
      const preset = UNIVERSAL_AI_PRESETS[provider] || UNIVERSAL_AI_PRESETS.custom;
      return {
        provider,
        apiKey: uToken,
        baseUrl: (uBase || preset.baseUrl).replace(/\/+$/, ""),
        model: uModel || preset.defaultModel
      };
    }
  } catch {
    // Ignore
  }

  const groqKey = getActiveGroqToken();
  if (groqKey) {
    return {
      provider: "groq",
      apiKey: groqKey,
      baseUrl: UNIVERSAL_AI_PRESETS.groq.baseUrl,
      model: getActiveGroqModel() || DEFAULT_GROQ_MODEL
    };
  }

  return {
    provider: "none",
    apiKey: "",
    baseUrl: "",
    model: ""
  };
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
  const universal = getActiveUniversalAiConfig();
  if (universal.apiKey) {
    headers["x-ai-provider"] = universal.provider;
    headers["x-ai-api-key"] = universal.apiKey;
    if (universal.baseUrl) headers["x-ai-base-url"] = universal.baseUrl;
    if (universal.model) headers["x-ai-model"] = universal.model;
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

async function callDirectUniversalAi(opts: {
  model?: string;
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ content: string; modelUsed: string }> {
  const cfg = getActiveUniversalAiConfig();
  if (!cfg.apiKey) {
    throw new Error(
      "الخادم الخلفي (/api/ai) غير متاح أو بدون مفتاح، ولا يوجد مفتاح ذكاء اصطناعي نشط في خزنة التوكينات."
    );
  }

  const cleanBase = (cfg.baseUrl || UNIVERSAL_AI_PRESETS[cfg.provider]?.baseUrl || "").replace(/\/chat\/completions\/?$/i, "").replace(/\/+$/, "");
  if (!cleanBase) {
    throw new Error("Base URL is required for custom AI provider");
  }
  const endpointUrl = `${cleanBase}/chat/completions`;
  const preset = UNIVERSAL_AI_PRESETS[cfg.provider] || UNIVERSAL_AI_PRESETS.custom;

  const explicitModel = String(opts.model || "").trim();
  const primary =
    explicitModel && explicitModel !== "auto" && explicitModel !== "active-vault"
      ? cfg.provider === "groq"
        ? resolveClientGroqModel(explicitModel)
        : explicitModel
      : cfg.model || preset.defaultModel;

  const queue: string[] = [primary];
  for (const fb of preset.freeModels) {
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

      const headers: Record<string, string> = {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json"
      };
      if (cfg.provider === "openrouter") {
        headers["HTTP-Referer"] = typeof window !== "undefined" ? window.location.origin : "https://smart-workspace.local";
        headers["X-Title"] = "Smart Bookmark & Email Manager";
      }

      const resp = await fetch(endpointUrl, {
        method: "POST",
        headers,
        body: JSON.stringify(payload)
      });

      const data: any = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg = data?.error?.message || data?.message || `${cfg.provider} HTTP ${resp.status}`;
        if (resp.status === 401 || msg.toLowerCase().includes("invalid api key")) {
          throw new Error(msg);
        }
        if (
          opts.jsonMode &&
          (resp.status === 400 || resp.status === 422) &&
          (msg.toLowerCase().includes("response_format") || msg.toLowerCase().includes("json"))
        ) {
          const retry = await fetch(endpointUrl, {
            method: "POST",
            headers,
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
              modelUsed: `${cfg.provider} (${candidate})`
            };
          }
        }
        lastError = new Error(msg);
        continue;
      }

      return {
        content: String(data?.choices?.[0]?.message?.content || ""),
        modelUsed: `${cfg.provider} (${candidate})`
      };
    } catch (err: any) {
      lastError = err;
      if (String(err?.message || "").toLowerCase().includes("invalid api key")) {
        throw err;
      }
    }
  }

  throw lastError || new Error(`${cfg.provider} API call failed across all fallback models`);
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
    aiConfigured: boolean;
    activeProvider: string;
    activeModel: string;
    geminiConfigured: boolean;
    serverEnvConfigured: boolean;
    hasClientKey: boolean;
  }> {
    const universal = getActiveUniversalAiConfig();
    const hasClientKey = Boolean(universal.apiKey);
    try {
      const resp = await trackedFetch("/api/health", { method: "GET", headers: getAiHeaders() }, "ai");
      const contentType = resp.headers.get("content-type") || "";
      if (resp.ok && contentType.includes("application/json")) {
        const data: any = await resp.json().catch(() => ({}));
        return {
          backendAvailable: true,
          groqConfigured: Boolean(data?.groqConfigured),
          aiConfigured: Boolean(data?.aiConfigured || data?.groqConfigured || data?.geminiConfigured || hasClientKey),
          activeProvider: String(data?.activeProvider || universal.provider || "none"),
          activeModel: String(data?.activeModel || universal.model || DEFAULT_GROQ_MODEL),
          geminiConfigured: Boolean(data?.geminiConfigured),
          serverEnvConfigured: Boolean(data?.serverEnvConfigured),
          hasClientKey
        };
      }
    } catch {
      // Static host or offline
    }
    return {
      backendAvailable: false,
      groqConfigured: hasClientKey && universal.provider === "groq",
      aiConfigured: hasClientKey,
      activeProvider: universal.provider,
      activeModel: universal.model || DEFAULT_GROQ_MODEL,
      geminiConfigured: false,
      serverEnvConfigured: false,
      hasClientKey
    };
  }

  static saveInlineAiConfig(cfg: {
    provider?: string;
    apiKey: string;
    baseUrl?: string;
    model?: string;
  }): void {
    const cleanKey = cfg.apiKey.trim();
    if (!cleanKey) {
      localStorage.removeItem("sm_active_ai_provider");
      localStorage.removeItem("sm_active_ai_token");
      localStorage.removeItem("sm_active_ai_base_url");
      localStorage.removeItem("sm_active_ai_model");
      localStorage.removeItem("sm_active_groq_token");
      localStorage.removeItem("sm_active_groq_model");
      return;
    }

    const provider = (cfg.provider || inferClientProviderFromKey(cleanKey) || "custom").trim().toLowerCase();
    const preset = UNIVERSAL_AI_PRESETS[provider] || UNIVERSAL_AI_PRESETS.custom;
    const baseUrl = (cfg.baseUrl || preset.baseUrl).trim();
    const model = (cfg.model || preset.defaultModel).trim();

    localStorage.setItem("sm_active_ai_provider", provider);
    localStorage.setItem("sm_active_ai_token", cleanKey);
    if (baseUrl) {
      localStorage.setItem("sm_active_ai_base_url", baseUrl);
    } else {
      localStorage.removeItem("sm_active_ai_base_url");
    }
    if (model) {
      localStorage.setItem("sm_active_ai_model", model);
    } else {
      localStorage.removeItem("sm_active_ai_model");
    }

    if (provider === "groq") {
      localStorage.setItem("sm_active_groq_token", cleanKey);
      if (model) localStorage.setItem("sm_active_groq_model", model);
    } else {
      localStorage.removeItem("sm_active_groq_token");
      localStorage.removeItem("sm_active_groq_model");
    }
  }

  static getInlineAiConfig(): { provider: string; apiKey: string; baseUrl: string; model: string } {
    return getActiveUniversalAiConfig();
  }

  static saveInlineGroqKey(apiKey: string): void {
    this.saveInlineAiConfig({ provider: "groq", apiKey });
  }

  static getSavedInlineGroqKey(): string {
    return getActiveUniversalAiConfig().apiKey;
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

      const { content } = await callDirectUniversalAi({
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

      const { content } = await callDirectUniversalAi({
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
    const attachments = context.attachments || [];
    const ssoEmails = Array.isArray(context.ssoEmails) ? context.ssoEmails : [];
    const hasAttachments = attachments.length > 0;
    const hasBinaryOnlyAttachments = attachments.some((a) => !a.textContent && Boolean(a.dataBase64));

    if (isLocalBuiltinPreferred(model) && !hasBinaryOnlyAttachments) {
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
      // Use multimodal endpoint whenever attachments exist OR free Gemini engine is selected
      const endpoint = hasAttachments || model === "gemini-4-hydrogen" ? "/api/ai/multimodal-chat" : "/api/ai/chat";
      const res = await postBackendOrDetectStatic<{
        text: string;
        action?: string;
        payload?: any;
        modelUsed?: string;
      }>(endpoint, {
        messages,
        attachments: hasAttachments ? attachments : undefined,
        bookmarks,
        emails,
        ssoEmails,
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
      const ssoSummary = ssoEmails.length > 0 ? `\nIMPORTED FILE / QUICK SSO EMAILS:\n${ssoEmails.map((em) => `- ${em}`).join("\n")}` : "";
      const fSummary = folderSummaries
        .map((f) => `- Folder "${f.name}" (ID: ${f.id}, Type: ${f.type})`)
        .join("\n");
      const attachmentTextContext = attachments
        .map((att) =>
          att.textContent
            ? `\n[File: ${att.name} (${att.mimeType})]\n${att.textContent.slice(0, 30000)}`
            : `\n[Attached file: ${att.name} (${att.mimeType})]`
        )
        .join("\n");

      const systemInstruction = `${customSystem}
Primary user language: ${language === "ar" ? "Arabic (العربية)" : "English"}.
BOOKMARKS:\n${bSummary || "None"}
EMAILS:\n${eSummary || "None"}${ssoSummary}
FOLDERS:\n${fSummary || "None"}
TAGS: ${JSON.stringify(tagSummaries)}
PROMPTS: ${JSON.stringify(promptSummaries)}
TOKENS: ${JSON.stringify(safeTokenSummaries)}
Always return STRICT valid JSON.`;

      const { content, modelUsed } = await callDirectUniversalAi({
        model,
        jsonMode: true,
        messages: [
          { role: "system", content: systemInstruction },
          ...messages.map((m, idx, arr) => ({
            role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
            content:
              idx === arr.length - 1 && attachmentTextContext
                ? `${String(m.content || "")}${attachmentTextContext}`
                : String(m.content || "")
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

  static async searchWeb(query: string, language: string = "ar"): Promise<WebSearchResult> {
    const res = await postBackendOrDetectStatic<WebSearchResult>("/api/ai/web-search", { query, language });
    if (res.mode === "backend") {
      return {
        answer: res.data.answer || "",
        sources: Array.isArray(res.data.sources) ? res.data.sources : [],
        provider: res.data.provider || "web-search"
      };
    }
    throw new Error(language === "ar" ? "خدمة البحث على الإنترنت غير متاحة حالياً." : "Web search endpoint unavailable.");
  }

  static async searchWebImages(query: string, count: number = 6): Promise<{ images: WebImageResult[]; translatedQuery?: string }> {
    const res = await postBackendOrDetectStatic<{ images: WebImageResult[]; translatedQuery?: string }>("/api/ai/image-search", {
      query,
      count
    });
    if (res.mode === "backend") {
      return {
        images: Array.isArray(res.data.images) ? res.data.images : [],
        translatedQuery: res.data.translatedQuery
      };
    }
    throw new Error("Web image search endpoint unavailable.");
  }

  static async generateFreeImage(
    prompt: string,
    referenceImage?: { mimeType: string; dataBase64: string }
  ): Promise<GeneratedImageResult> {
    const res = await postBackendOrDetectStatic<GeneratedImageResult>("/api/ai/generate-image", {
      prompt,
      referenceImage
    });
    if (res.mode === "backend") {
      return res.data;
    }
    throw new Error("Image generation endpoint unavailable.");
  }

  static async transcribeAudio(
    dataBase64: string,
    mimeType: string,
    language: string = "ar"
  ): Promise<{ text: string; modelUsed?: string }> {
    const res = await postBackendOrDetectStatic<{ text: string; modelUsed?: string }>("/api/ai/transcribe", {
      dataBase64,
      mimeType,
      language
    });
    if (res.mode === "backend") {
      return res.data;
    }
    throw new Error(language === "ar" ? "تعذر تحويل الصوت إلى نص عبر الخادم." : "Audio transcription endpoint unavailable.");
  }

  static async generateSpeech(text: string, voiceName: string = "Kore"): Promise<{ audioDataUrl: string; modelUsed?: string }> {
    const res = await postBackendOrDetectStatic<{ audioDataUrl: string; modelUsed?: string }>("/api/ai/tts", {
      text,
      voiceName
    });
    if (res.mode === "backend") {
      return res.data;
    }
    throw new Error("TTS endpoint unavailable.");
  }

  static downloadBlobFile(filename: string, content: string, mimeType: string = "text/plain;charset=utf-8"): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename || "download.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  static downloadDataUrlFile(filename: string, dataUrl: string): void {
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = filename || "image.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  static async downloadExternalImage(imageUrl: string, filename: string = "web-image"): Promise<void> {
    try {
      const proxyUrl = `/api/ai/proxy-download-image?url=${encodeURIComponent(imageUrl)}&filename=${encodeURIComponent(filename)}`;
      const resp = await fetch(proxyUrl);
      if (resp.ok) {
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const ext = blob.type.includes("png") ? "png" : blob.type.includes("webp") ? "webp" : blob.type.includes("svg") ? "svg" : "jpg";
        a.download = filename.includes(".") ? filename : `${filename}.${ext}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return;
      }
    } catch {
      // Fallback below
    }
    const a = document.createElement("a");
    a.href = imageUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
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

      const { content } = await callDirectUniversalAi({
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

      const { content } = await callDirectUniversalAi({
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
      // Fallback to direct provider check below
    }

    const token = payload.tokenValue.trim();
    const prov = String(payload.provider || inferClientProviderFromKey(token) || "custom").toLowerCase();
    const preset = UNIVERSAL_AI_PRESETS[prov];
    const cleanBase = (payload.baseUrl || preset?.baseUrl || "").replace(/\/chat\/completions\/?$/i, "").replace(/\/+$/, "");

    if (token && cleanBase) {
      try {
        const modelsUrl = cleanBase.endsWith("/models") ? cleanBase : `${cleanBase}/models`;
        const resp = await fetch(modelsUrl, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }
        });
        const data: any = await resp.json().catch(() => ({}));
        if (resp.ok) {
          const count = Array.isArray(data?.data) ? data.data.length : undefined;
          return {
            valid: true,
            status: resp.status,
            detail: count !== undefined ? `Verified ${prov.toUpperCase()} (${count} models accessible)` : "Verified & Active",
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

  static async fetchGroqModels(
    customApiKey?: string,
    provider?: string,
    customBaseUrl?: string
  ): Promise<{ live: boolean; defaultModel: string; models: string[] }> {
    const universal = getActiveUniversalAiConfig();
    const targetProvider = (provider || (universal.provider !== "none" ? universal.provider : "groq")).toLowerCase();
    const preset = UNIVERSAL_AI_PRESETS[targetProvider] || UNIVERSAL_AI_PRESETS.groq;
    const headers = getAiHeaders();
    if (customApiKey?.trim()) {
      headers["x-ai-api-key"] = customApiKey.trim();
      headers["x-ai-provider"] = targetProvider;
      if (targetProvider === "groq") headers["x-groq-api-key"] = customApiKey.trim();
    }
    if (customBaseUrl?.trim()) {
      headers["x-ai-base-url"] = customBaseUrl.trim();
    }
    try {
      const response = await trackedFetch(
        `/api/ai/models?provider=${encodeURIComponent(targetProvider)}`,
        { method: "GET", headers },
        "ai"
      );
      const contentType = response.headers.get("content-type") || "";
      if (response.ok && contentType.includes("application/json")) {
        const data = await response.json().catch(() => ({}));
        return {
          live: Boolean(data?.live),
          defaultModel: String(data?.defaultModel || preset.defaultModel || DEFAULT_GROQ_MODEL),
          models: Array.isArray(data?.models) ? data.models : preset.freeModels
        };
      }
    } catch {
      // Fall through to direct model query
    }

    const apiKey = customApiKey?.trim() || universal.apiKey || getActiveGroqToken();
    const directBase = (customBaseUrl?.trim() || preset.baseUrl || "").replace(/\/+$/, "");
    if (apiKey && directBase) {
      try {
        const resp = await fetch(`${directBase}/models`, {
          headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" }
        });
        if (resp.ok) {
          const payload: any = await resp.json().catch(() => ({}));
          const liveModels = Array.isArray(payload?.data)
            ? payload.data
                .map((x: any) => String(x?.id || "").trim())
                .filter((id: string) => Boolean(id) && (targetProvider !== "groq" || !isNonChatGroqModel(id)))
            : [];
          if (liveModels.length > 0) {
            return { live: true, defaultModel: preset.defaultModel, models: liveModels.slice(0, 25) };
          }
        }
      } catch {
        // Ignore network errors
      }
    }

    return {
      live: false,
      defaultModel: preset.defaultModel || DEFAULT_GROQ_MODEL,
      models: preset.freeModels.length > 0 ? preset.freeModels : GROQ_FREE_FALLBACK_MODELS
    };
  }
}
