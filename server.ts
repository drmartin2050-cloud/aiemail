/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import express, { Request, Response } from "express";
import path from "path";
import crypto from "crypto";
import dns from "dns/promises";
import net from "net";
import { createServer as createViteServer } from "vite";
import * as dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config();

const app = express();
app.use(express.json({ limit: "10mb" }));

const PORT = Number(process.env.PORT) || 3000;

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

const groqModelsCache = new Map<string, { models: string[]; fetchedAt: number }>();

const rawServerGroqKey = (process.env.GROQ_API_KEY || "").trim();
const SERVER_GROQ_KEY =
  rawServerGroqKey && rawServerGroqKey !== "MY_GROQ_API_KEY" ? rawServerGroqKey : "";

if (SERVER_GROQ_KEY) {
  console.log("Groq AI server configuration loaded.");
} else {
  console.warn("GROQ_API_KEY is not set in environment; user vault Groq tokens (x-groq-api-key) can still be used.");
}

function resolveGroqKey(req: Request): string {
  const headerKey = (req.header("x-groq-api-key") || "").trim();
  if (headerKey && headerKey !== "MY_GROQ_API_KEY") {
    return headerKey;
  }
  return SERVER_GROQ_KEY;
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

function resolveGroqModel(modelInput?: string, headerModel?: string): string {
  const raw = String(modelInput || "").trim();
  const m = raw.toLowerCase();
  const customHeader = String(headerModel || "").trim();

  if (!m || m === "auto" || m === "groq-70b" || m === "gpt-oss-120b" || m === "groq-120b") {
    if (customHeader && !isNonChatGroqModel(customHeader)) {
      return customHeader;
    }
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
  if (!isNonChatGroqModel(raw)) {
    return raw;
  }
  return DEFAULT_GROQ_MODEL;
}

async function fetchAvailableGroqChatModels(apiKey: string): Promise<string[]> {
  const keyHash = crypto.createHash("sha256").update(apiKey).digest("hex").slice(0, 16);
  const cached = groqModelsCache.get(keyHash);
  if (cached && Date.now() - cached.fetchedAt < 5 * 60 * 1000) {
    return cached.models;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(GROQ_MODELS_URL, {
      method: "GET",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json"
      }
    });
    if (!resp.ok) {
      return [];
    }
    const payload: any = await resp.json().catch(() => ({}));
    const list: string[] = Array.isArray(payload?.data)
      ? payload.data
          .map((item: any) => String(item?.id || "").trim())
          .filter((id: string) => Boolean(id) && !isNonChatGroqModel(id))
      : [];

    // Order preferred free working models first, then any remaining chat models returned by Groq
    const ordered: string[] = [];
    for (const pref of GROQ_FREE_FALLBACK_MODELS) {
      if (list.includes(pref)) ordered.push(pref);
    }
    for (const id of list) {
      if (!ordered.includes(id)) ordered.push(id);
    }

    groqModelsCache.set(keyHash, { models: ordered, fetchedAt: Date.now() });
    return ordered;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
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

async function singleGroqRequest(opts: {
  apiKey: string;
  model: string;
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const body: Record<string, any> = {
      model: opts.model,
      messages: opts.messages,
      temperature: opts.temperature ?? 0.25,
      max_tokens: opts.maxTokens ?? 1500
    };
    if (opts.jsonMode) {
      body.response_format = { type: "json_object" };
    }

    const resp = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${opts.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    const data: any = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const errMsg = data?.error?.message || data?.message || `Groq API HTTP ${resp.status}`;
      const error = new Error(errMsg) as Error & { statusCode?: number };
      error.statusCode = resp.status;
      throw error;
    }

    return String(data?.choices?.[0]?.message?.content || "");
  } finally {
    clearTimeout(timer);
  }
}

async function callGroqChatWithMeta(opts: {
  apiKey: string;
  model?: string;
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ content: string; modelUsed: string }> {
  const primary = opts.model || DEFAULT_GROQ_MODEL;
  const queue: string[] = [primary];
  for (const fallback of GROQ_FREE_FALLBACK_MODELS) {
    if (!queue.includes(fallback)) queue.push(fallback);
  }

  let liveListLoaded = false;
  let lastError: any = null;

  for (let i = 0; i < queue.length; i++) {
    const candidate = queue[i];
    try {
      const content = await singleGroqRequest({
        ...opts,
        model: candidate
      });
      return { content, modelUsed: candidate };
    } catch (err: any) {
      lastError = err;
      const status = Number(err?.statusCode || 500);
      const msgLower = String(err?.message || "").toLowerCase();

      // Invalid API key won't succeed on another model
      if (status === 401 || msgLower.includes("invalid api key")) {
        throw err;
      }

      // If json_object format is rejected by this model, retry same model without jsonMode
      if (
        opts.jsonMode &&
        status === 400 &&
        (msgLower.includes("response_format") || msgLower.includes("json_validate_failed") || msgLower.includes("failed to generate json"))
      ) {
        try {
          const content = await singleGroqRequest({
            ...opts,
            model: candidate,
            jsonMode: false
          });
          return { content, modelUsed: candidate };
        } catch (retryErr: any) {
          lastError = retryErr;
        }
      }

      // On first failure, also discover live active chat models from the user's Groq account
      if (!liveListLoaded) {
        liveListLoaded = true;
        const liveModels = await fetchAvailableGroqChatModels(opts.apiKey);
        for (const lm of liveModels) {
          if (!queue.includes(lm)) {
            queue.push(lm);
          }
        }
      }
    }
  }

  throw lastError || new Error("All free Groq models failed to respond");
}

async function callGroqChat(opts: {
  apiKey: string;
  model?: string;
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const { content } = await callGroqChatWithMeta(opts);
  return content;
}

const VALID_CATEGORIES = new Set(["WORK", "STUDY", "TECH", "ENTERTAINMENT", "OTHER"]);

function normalizeCategory(raw: unknown): "WORK" | "STUDY" | "TECH" | "ENTERTAINMENT" | "OTHER" {
  const upper = String(raw || "").trim().toUpperCase();
  if (VALID_CATEGORIES.has(upper)) {
    return upper as "WORK" | "STUDY" | "TECH" | "ENTERTAINMENT" | "OTHER";
  }
  if (upper === "PERSONAL" || upper === "NEWSLETTER" || upper === "COMMERCE" || upper === "SUPPORT") {
    return "WORK";
  }
  return "OTHER";
}

function getHostname(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return "example.com";
  }
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split(".").map((x) => Number(x));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (net.isIPv4(normalized)) {
    return isPrivateOrReservedIpv4(normalized);
  }
  if (net.isIPv6(normalized)) {
    if (normalized === "::1" || normalized === "::") return true;
    if (normalized.startsWith("::ffff:")) {
      const mapped = normalized.slice("::ffff:".length);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIpv4(mapped);
    }
    if (normalized.startsWith("fe80:") || normalized.startsWith("fc") || normalized.startsWith("fd")) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Unsupported protocol");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Blocked internal hostname");
  }
  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Blocked private IP address");
    }
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error("DNS resolution returned no records");
  }
  for (const rec of records) {
    if (isPrivateOrReservedIp(rec.address)) {
      throw new Error("Blocked DNS resolution to private IP");
    }
  }
  return parsed;
}

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "yopmail.com",
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "guerrillamailblock.com",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamail.de",
  "sharklasers.com",
  "grr.la",
  "pokemail.net",
  "spam4.me",
  "trashmail.com",
  "10minutemail.com",
  "10minutemail.net",
  "dispostable.com",
  "mail.tm",
  "euploading.com",
  "vjuum.com",
  "vbyto.com",
  "vebto.com",
  "vebto.org",
  "1secmail.com",
  "1secmail.org",
  "1secmail.net"
]);

// ==========================================
// API ROUTE 0: HEALTH CHECK
// ==========================================
app.get("/api/health", (req: Request, res: Response): void => {
  const groqKey = resolveGroqKey(req);
  res.json({
    ok: true,
    provider: "groq",
    defaultModel: DEFAULT_GROQ_MODEL,
    fastModel: FAST_GROQ_MODEL,
    fallbackModels: GROQ_FREE_FALLBACK_MODELS,
    groqConfigured: Boolean(groqKey),
    serverEnvConfigured: Boolean(SERVER_GROQ_KEY),
    timestamp: new Date().toISOString()
  });
});

app.get("/api/ai/models", async (req: Request, res: Response): Promise<void> => {
  const groqKey = resolveGroqKey(req);
  if (!groqKey) {
    res.json({
      ok: true,
      live: false,
      defaultModel: DEFAULT_GROQ_MODEL,
      models: GROQ_FREE_FALLBACK_MODELS
    });
    return;
  }
  const liveModels = await fetchAvailableGroqChatModels(groqKey);
  res.json({
    ok: true,
    live: liveModels.length > 0,
    defaultModel: DEFAULT_GROQ_MODEL,
    models: liveModels.length > 0 ? liveModels : GROQ_FREE_FALLBACK_MODELS
  });
});

// ==========================================
// API ROUTE 1: ANALYZE WEBSITE URL (GROQ AI AUTO-FILL)
// ==========================================
async function handleAnalyzeUrl(req: Request, res: Response): Promise<void> {
  const { url, language } = req.body || {};
  if (!url) {
    res.status(400).json({ error: "URL parameter is missing" });
    return;
  }
  const groqKey = resolveGroqKey(req);
  if (!groqKey) {
    res.status(503).json({
      error: "GROQ_API_KEY is not configured. Add it in server Secrets or activate a Groq token in the Tokens & API Keys Vault."
    });
    return;
  }

  const host = getHostname(url);

  try {
    const prompt = `Analyze this URL address: "${url}".
Suggest appropriate metadata for a bookmarks manager in valid JSON format with these exact keys:
"title": (string, concise page title in ${language === "ar" ? "Arabic" : "English"}),
"description": (string, brief meta description summarizing why to visit in ${language === "ar" ? "Arabic" : "English"}),
"category": (string, strictly must be one of: "WORK", "STUDY", "TECH", "ENTERTAINMENT", "OTHER"),
"tags": (array of strings, 3-4 lowercase keyword tags matching this site).
Return ONLY raw JSON.`;

    const textResult = await callGroqChat({
      apiKey: groqKey,
      model: resolveGroqModel(undefined, req.header("x-groq-model")),
      jsonMode: true,
      messages: [
        { role: "system", content: "You are a precise bookmark metadata analyzer. Always reply in valid JSON." },
        { role: "user", content: prompt }
      ]
    });

    const parsed = extractJsonObject(textResult || "{}");

    res.json({
      title: parsed.title || `${host} Bookmark`,
      description: parsed.description || "Synthesized bookmark link summary.",
      category: normalizeCategory(parsed.category),
      tags: Array.isArray(parsed.tags) ? parsed.tags : ["web"],
      faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
    });
  } catch (err: any) {
    const status = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
    console.error("Groq Analyze URL error:", err?.message || err);
    res.status(status).json({ error: err?.message || "Analyze failed" });
  }
}

app.post("/api/ai/analyze-url", handleAnalyzeUrl);
app.post("/api/gemini/analyze-url", handleAnalyzeUrl);

// ==========================================
// API ROUTE 2: REAL EMAIL SYNTAX + DNS MX VERIFICATION
// ==========================================
async function handleVerifyEmail(req: Request, res: Response): Promise<void> {
  const { email } = req.body;
  const trimmed = typeof email === "string" ? email.trim() : "";
  const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

  if (!trimmed || !emailRegex.test(trimmed)) {
    res.status(400).json({
      valid: false,
      hasMx: false,
      mxRecords: [],
      isDisposable: false,
      company: "",
      domain: "",
      nameHeuristic: "",
      error: "Invalid email syntax"
    });
    return;
  }

  const [localPart, rawDomain] = trimmed.split("@");
  const domainPart = rawDomain.toLowerCase();

  const isDisposable =
    DISPOSABLE_DOMAINS.has(domainPart) ||
    domainPart.includes("tempmail") ||
    domainPart.includes("dispos") ||
    domainPart.includes("guerrillamail") ||
    domainPart.includes("10minutemail");

  let mxRecords: { exchange: string; priority: number }[] = [];
  let hasMx = false;

  try {
    const resolved = await Promise.race([
      dns.resolveMx(domainPart),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("MX lookup timeout")), 3500))
    ]);
    if (Array.isArray(resolved) && resolved.length > 0) {
      hasMx = true;
      mxRecords = resolved
        .slice()
        .sort((a, b) => a.priority - b.priority)
        .slice(0, 5);
    }
  } catch {
    hasMx = false;
  }

  const nameHeuristic = localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((x: string) => x.charAt(0).toUpperCase() + x.slice(1))
    .join(" ");
  const companyHeuristic = domainPart.split(".")[0].toUpperCase();

  res.json({
    valid: hasMx && !isDisposable,
    hasMx,
    mxRecords,
    isDisposable,
    company: companyHeuristic,
    domain: domainPart,
    nameHeuristic
  });
}

app.post("/api/ai/verify-email", handleVerifyEmail);
app.post("/api/gemini/verify-email", handleVerifyEmail);

// ==========================================
// API ROUTE 3: NATURAL LANGUAGE SEARCH (GROQ)
// ==========================================
async function handleNaturalSearch(req: Request, res: Response): Promise<void> {
  const { query, bookmarks = [], emails = [] } = req.body || {};
  if (!query) {
    res.status(400).json({ error: "Query parameter is missing" });
    return;
  }
  const groqKey = resolveGroqKey(req);
  if (!groqKey) {
    res.status(503).json({
      error: "GROQ_API_KEY is not configured. Add it in server Secrets or activate a Groq token in the Tokens & API Keys Vault."
    });
    return;
  }

  try {
    const prompt = `You are a semantic query matching helper.
The user is searching for: "${query}".
We have saved databases of:
- BOOKMARKS: ${JSON.stringify(bookmarks.map((b: any) => ({ id: b.id, title: b.title, desc: b.description, url: b.url, cat: b.category, tags: b.tags, favorite: b.favorite })))}
- EMAILS: ${JSON.stringify(emails.map((e: any) => ({ id: e.id, name: e.name, email: e.email, comp: e.company, tags: e.tags, favorite: e.favorite })))}

Search semantically across their titles, URLs, notes, priorities, favorite flags, companies, and category tags.
Provide your suggested listings in a strictly validated JSON structure with these exact keys:
"bookmarkIds": (array of strings representing matching Bookmark IDs),
"emailIds": (array of strings representing matching EmailContact IDs).

Return ONLY raw JSON.`;

    const raw = await callGroqChat({
      apiKey: groqKey,
      model: FAST_GROQ_MODEL,
      jsonMode: true,
      messages: [
        { role: "system", content: "You are a semantic search engine. Always reply in valid JSON." },
        { role: "user", content: prompt }
      ]
    });

    const parsed = extractJsonObject(raw || "{}");
    res.json({
      bookmarkIds: Array.isArray(parsed.bookmarkIds) ? parsed.bookmarkIds : [],
      emailIds: Array.isArray(parsed.emailIds) ? parsed.emailIds : []
    });
  } catch (err: any) {
    const status = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
    console.error("Groq semantic search failed:", err?.message || err);
    res.status(status).json({ error: err?.message || "Natural search failed" });
  }
}

app.post("/api/ai/natural-search", handleNaturalSearch);
app.post("/api/gemini/natural-search", handleNaturalSearch);

// ==========================================
// API ROUTE 4: CONVERSATIONAL ASSISTANT (GROQ CHAT)
// ==========================================
async function handleAiChat(req: Request, res: Response): Promise<void> {
  const {
    messages,
    bookmarks = [],
    emails = [],
    folders = [],
    tags = [],
    prompts = [],
    tokens = [],
    language,
    model = "auto",
    systemPromptOverride
  } = req.body || {};
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "Missing transcript history" });
    return;
  }
  const groqKey = resolveGroqKey(req);
  if (!groqKey) {
    res.status(503).json({
      error: "GROQ_API_KEY is not configured. Add it in server Secrets or activate a Groq token in the Tokens & API Keys Vault."
    });
    return;
  }

  const selectedGroqModel = resolveGroqModel(model, req.header("x-groq-model"));
  const conciseMode = selectedGroqModel === FAST_GROQ_MODEL || selectedGroqModel === "llama-3.1-8b-instant";
  const modelLabel = `Groq (${selectedGroqModel})`;

  try {
    const bSummary = bookmarks
      .map((b: any) => `- ${b.title || "Untitled"}: URL: ${b.url}, Cat: ${b.category}, FolderId: ${b.folderId || "none"}, Tags: ${(b.tags || []).join(",")}, Fav: ${b.favorite}, Broken: ${Boolean(b.isBroken)}, ID: ${b.id}`)
      .join("\n");
    const eSummary = emails
      .map((e: any) => `- ${e.name || "NoName"}: Mail: ${e.email}, Comp: ${e.company || "None"}, FolderId: ${e.folderId || "none"}, Priority: ${e.priority}, ID: ${e.id}`)
      .join("\n");
    const fSummary = Array.isArray(folders)
      ? folders.map((f: any) => `- ${f.name} (ID: ${f.id}, Type: ${f.type})`).join("\n")
      : "";
    const tSummary = Array.isArray(tags) ? tags.map((tg: any) => `${tg.name} (${tg.id})`).join(", ") : "";
    const pSummary = Array.isArray(prompts)
      ? prompts.map((pr: any) => `- ${pr.titleAr || pr.titleEn} (ID: ${pr.id})`).join("\n")
      : "";
    const tokSummary = Array.isArray(tokens)
      ? tokens.map((tk: any) => `- ${tk.name} [${tk.provider}] active=${Boolean(tk.isActive)} (ID: ${tk.id})`).join("\n")
      : "";

    const baseDirective =
      typeof systemPromptOverride === "string" && systemPromptOverride.trim()
        ? systemPromptOverride.trim()
        : `You are a full-capability Smart Workspace AI Controller powered by ${modelLabel}.
You MUST output STRICT valid JSON matching this schema:
{
  "text": "Confirmation or response message to the user in ${language === "ar" ? "Arabic" : "English"}",
  "action": "save-bookmark" | "save-email" | "save-token" | "create-folder" | "create-tag" | "save-prompt" | "delete-bookmark" | "delete-email" | "move-to-folder" | "search-workspace" | "merge-duplicates" | "delete-broken-links" | "audit-links" | "navigate" | "none",
  "payload": <object or null>
}
ACTION PAYLOADS:
- save-bookmark: { "url": "https://...", "title": "...", "description": "...", "category": "WORK"|"STUDY"|"TECH"|"ENTERTAINMENT"|"OTHER", "tags": ["..."], "folderName": "optional" }
- save-email: { "email": "...", "name": "...", "domain": "...", "company": "...", "category": "WORK"|"STUDY"|"TECH"|"ENTERTAINMENT"|"OTHER", "tags": ["..."], "notes": "..." }
- save-token: { "name": "...", "provider": "groq"|"openai"|"anthropic"|"huggingface"|"github"|"firebase"|"supabase"|"custom", "tokenValue": "...", "baseUrl": "optional", "model": "optional", "isActive": true }
- create-folder: { "name": "...", "type": "bookmark"|"email"|"all" }
- create-tag: { "name": "...", "color": "#6366f1" }
- save-prompt: { "titleAr": "...", "titleEn": "...", "promptText": "...", "targetProvider": "groq", "categoryAr": "...", "categoryEn": "..." }
- delete-bookmark: { "id": "optional", "url": "optional", "title": "optional", "permanent": false }
- delete-email: { "id": "optional", "email": "optional" }
- move-to-folder: { "itemType": "bookmark"|"email", "itemId": "optional", "query": "optional title/url/email", "folderId": "optional", "folderName": "optional" }
- search-workspace: { "query": "...", "bookmarkIds": ["..."], "emailIds": ["..."], "navigateTo": "optional bookmarks|emails|tokens|prompts|supabase_explorer|code_studio" }
- merge-duplicates: null
- delete-broken-links: { "permanent": false }
- audit-links: null
- navigate: { "section": "dashboard|bookmarks|register_bookmark|emails|tokens|prompts|data_hub|supabase_explorer|code_studio|appearance|settings|analytics|n8n|trash" }`;

    const systemInstruction = `${baseDirective}
The primary language is ${language === "ar" ? "Arabic (العربية)" : "English"}. Respond in this language clearly.${conciseMode ? " Keep responses extra brief." : ""}

BOOKMARKS DATASET:\n${bSummary || "No active bookmarks recorded yet."}
CONTACTS DATASET:\n${eSummary || "No contacts saved yet."}
FOLDERS DATASET:\n${fSummary || "None"}
TAGS: ${tSummary || "None"}
PROMPTS:\n${pSummary || "None"}
TOKENS:\n${tokSummary || "None"}

Always return strictly valid JSON.`;

    const groqMessages: { role: "system" | "user" | "assistant"; content: string }[] = [
      { role: "system", content: systemInstruction },
      ...messages.map((m: any) => ({
        role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
        content: String(m.content || "")
      }))
    ];

    const { content: replyText, modelUsed } = await callGroqChatWithMeta({
      apiKey: groqKey,
      model: selectedGroqModel,
      jsonMode: true,
      messages: groqMessages
    });

    let parsed: any = {};
    try {
      parsed = extractJsonObject(replyText);
    } catch {
      parsed = {
        text: replyText,
        action: "none",
        payload: null
      };
    }

    if (parsed.payload && (parsed.action === "save-bookmark" || parsed.action === "save-email")) {
      parsed.payload.category = normalizeCategory(parsed.payload.category);
    }

    res.json({
      text: parsed.text || (language === "ar" ? "تمت العملية بنجاح." : "Completed."),
      action: parsed.action || "none",
      payload: parsed.payload || null,
      modelUsed
    });
  } catch (err: any) {
    const status = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
    console.error("Groq chat routing error:", err?.message || err);
    res.status(status).json({ error: err?.message || "Assistant transaction failed" });
  }
}

app.post("/api/ai/chat", handleAiChat);
app.post("/api/gemini/chat", handleAiChat);

// ==========================================
// API ROUTE 5: INTELLIGENT BROKEN URL FIXER (GROQ)
// ==========================================
async function handleFixBrokenUrl(req: Request, res: Response): Promise<void> {
  const { url, title, language } = req.body || {};
  if (!url) {
    res.status(400).json({ error: "URL parameter is missing" });
    return;
  }
  const groqKey = resolveGroqKey(req);
  if (!groqKey) {
    res.status(503).json({
      error: "GROQ_API_KEY is not configured. Add it in server Secrets or activate a Groq token in the Tokens & API Keys Vault."
    });
    return;
  }

  const isAr = language === "ar";

  try {
    const prompt = `You are an expert web routing and URL diagnostics assistant.
We have a broken/dead bookmark URL:
- URL: "${url}"
- TITLE: "${title || ""}"

Determine why it might be unreachable (typos, outdated HTTP vs HTTPS, moved domain).
Provide:
1. A concise diagnosis (1-2 sentences) in ${isAr ? "Arabic" : "English"}.
2. A list of 2-3 suggested corrected working URLs with short labels in ${isAr ? "Arabic" : "English"}.

Return JSON strictly:
{
  "diagnosis": "...",
  "suggestions": [
    { "url": "...", "label": "..." }
  ]
}`;

    const raw = await callGroqChat({
      apiKey: groqKey,
      model: resolveGroqModel(undefined, req.header("x-groq-model")),
      jsonMode: true,
      messages: [
        { role: "system", content: "You diagnose broken URLs and output valid JSON only." },
        { role: "user", content: prompt }
      ]
    });

    const parsed = extractJsonObject(raw || "{}");

    res.json({
      diagnosis: parsed.diagnosis || (isAr ? "تعذر تحديد تشخيص دقيق." : "Could not determine diagnosis."),
      suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : []
    });
  } catch (err: any) {
    const status = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
    console.error("Groq broken link fixer failed:", err?.message || err);
    res.status(status).json({ error: err?.message || "URL fixer failed" });
  }
}

app.post("/api/ai/fix-broken-url", handleFixBrokenUrl);
app.post("/api/gemini/fix-broken-url", handleFixBrokenUrl);

// ==========================================
// API ROUTE 6: ARABIC TO ENGLISH TRANSLATOR (GROQ)
// ==========================================
async function handleTranslate(req: Request, res: Response): Promise<void> {
  const { text } = req.body || {};
  if (!text || !String(text).trim()) {
    res.json({ translatedText: "" });
    return;
  }
  const groqKey = resolveGroqKey(req);
  if (!groqKey) {
    res.status(503).json({
      error: "GROQ_API_KEY is not configured. Add it in server Secrets or activate a Groq token in the Tokens & API Keys Vault."
    });
    return;
  }

  try {
    const prompt = `Translate the following text from Arabic to professional, prompt-engineering grade English. Ensure variable placeholders like [name], [arg] are preserved. Output ONLY the translated English text:\n\n${String(text).trim()}`;

    const translated = await callGroqChat({
      apiKey: groqKey,
      model: FAST_GROQ_MODEL,
      jsonMode: false,
      messages: [
        { role: "system", content: "You are a technical translator from Arabic to concise prompt-engineering English." },
        { role: "user", content: prompt }
      ]
    });

    res.json({ translatedText: translated.trim() });
  } catch (err: any) {
    const status = err?.statusCode && err.statusCode >= 400 && err.statusCode < 600 ? err.statusCode : 500;
    console.error("Groq translation fail:", err?.message || err);
    res.status(status).json({ error: err?.message || "Translation request failed" });
  }
}

app.post("/api/ai/translate", handleTranslate);
app.post("/api/gemini/translate", handleTranslate);

// ==========================================
// API ROUTE 6B: LIVE API TOKEN VERIFICATION (SSRF-GUARDED, ZERO LOGGING OF SECRETS)
// ==========================================
app.post("/api/tokens/verify", async (req: Request, res: Response): Promise<void> => {
  const provider = String(req.body?.provider || "custom").toLowerCase();
  const tokenValue = String(req.body?.tokenValue || "").trim();
  const baseUrl = typeof req.body?.baseUrl === "string" ? req.body.baseUrl.trim() : "";

  if (!tokenValue) {
    res.status(400).json({ valid: false, status: 400, detail: "Token value is required" });
    return;
  }

  let targetUrl = "";
  const headers: Record<string, string> = {
    "User-Agent": "SmartWorkspaceTokenVerifier/1.0",
    Accept: "application/json"
  };

  try {
    if (provider === "groq") {
      const base = baseUrl ? baseUrl.replace(/\/+$/, "") : "https://api.groq.com/openai/v1";
      targetUrl = base.endsWith("/models") ? base : `${base}/models`;
      headers.Authorization = `Bearer ${tokenValue}`;
    } else if (provider === "openai") {
      const base = baseUrl ? baseUrl.replace(/\/+$/, "") : "https://api.openai.com/v1";
      targetUrl = base.endsWith("/models") ? base : `${base}/models`;
      headers.Authorization = `Bearer ${tokenValue}`;
    } else if (provider === "github") {
      targetUrl = "https://api.github.com/user";
      headers.Authorization = `Bearer ${tokenValue}`;
    } else if (provider === "huggingface") {
      targetUrl = "https://huggingface.co/api/whoami-v2";
      headers.Authorization = `Bearer ${tokenValue}`;
    } else if (provider === "anthropic") {
      targetUrl = "https://api.anthropic.com/v1/models";
      headers["x-api-key"] = tokenValue;
      headers["anthropic-version"] = "2023-06-01";
    } else if (provider === "supabase") {
      if (!baseUrl) {
        res.status(400).json({
          valid: false,
          status: 400,
          detail: "Provide your Supabase Project URL (https://xxx.supabase.co) in Base URL."
        });
        return;
      }
      const base = baseUrl.replace(/\/+$/, "");
      targetUrl = base.endsWith("/rest/v1") ? `${base}/` : `${base}/rest/v1/`;
      headers.apikey = tokenValue;
      headers.Authorization = `Bearer ${tokenValue}`;
    } else if (baseUrl) {
      targetUrl = baseUrl;
      headers.Authorization = `Bearer ${tokenValue}`;
    } else {
      res.status(400).json({
        valid: false,
        status: 400,
        detail: "Provide a Base URL to test custom or Firebase API tokens live."
      });
      return;
    }

    const safeUrl = await assertSafeExternalUrl(targetUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);

    try {
      const upstream = await fetch(safeUrl.toString(), {
        method: "GET",
        signal: controller.signal,
        headers
      });
      const payload: any = await upstream.json().catch(() => ({}));

      if (upstream.ok) {
        let detail = `HTTP ${upstream.status} OK`;
        if (provider === "groq" || provider === "openai" || provider === "anthropic") {
          const count = Array.isArray(payload?.data) ? payload.data.length : undefined;
          detail = count !== undefined ? `Verified (${count} models accessible)` : "Verified & Active";
        } else if (provider === "github" && payload?.login) {
          detail = `Verified GitHub user: @${payload.login}`;
        } else if (provider === "huggingface" && payload?.name) {
          detail = `Verified HuggingFace account: ${payload.name}`;
        } else if (provider === "supabase") {
          detail = "Verified Supabase REST API & Key";
        }
        res.json({
          valid: true,
          status: upstream.status,
          detail,
          checkedAt: new Date().toISOString()
        });
        return;
      }

      const upstreamErr =
        payload?.error?.message ||
        payload?.message ||
        payload?.error ||
        `HTTP ${upstream.status}`;
      res.json({
        valid: false,
        status: upstream.status,
        detail: String(upstreamErr),
        checkedAt: new Date().toISOString()
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    res.status(400).json({
      valid: false,
      status: null,
      detail: err?.message || "Token verification failed",
      checkedAt: new Date().toISOString()
    });
  }
});

// ==========================================
// API ROUTE 6C: SUPABASE POSTGRESQL SYNC & CRUD (ALL 6 WORKSPACE TABLES)
// ==========================================
const SUPABASE_TABLES = ["bookmarks", "emails", "folders", "tags", "prompts", "tokens"] as const;
type SupabaseTableName = (typeof SUPABASE_TABLES)[number];
const SUPABASE_TABLE_SET = new Set<string>(SUPABASE_TABLES);

const SERVER_SUPABASE_URL = (process.env.SUPABASE_URL || "").trim();
const SERVER_SUPABASE_KEY = (
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  ""
).trim();

const SUPABASE_SCHEMA_SQL = `-- Smart Workspace Manager - Complete PostgreSQL Schema for Supabase
-- Run this script once in your Supabase Dashboard -> SQL Editor

create table if not exists public.bookmarks (
  id text not null,
  user_id text not null,
  url text not null,
  title text not null,
  description text default '',
  category text default 'OTHER',
  tags jsonb default '[]'::jsonb,
  favorite boolean default false,
  folder_id text,
  is_broken boolean default false,
  favicon_url text,
  visit_count integer default 0,
  created_at text,
  updated_at text,
  primary key (user_id, id)
);

create table if not exists public.emails (
  id text not null,
  user_id text not null,
  email text not null,
  name text,
  domain text not null,
  company text,
  category text default 'OTHER',
  tags jsonb default '[]'::jsonb,
  favorite boolean default false,
  priority text default 'medium',
  folder_id text,
  notes text,
  last_contacted text,
  communication_count integer default 0,
  verified boolean default false,
  is_disposable boolean default false,
  created_at text,
  updated_at text,
  primary key (user_id, id)
);

create table if not exists public.folders (
  id text not null,
  user_id text not null,
  name text not null,
  parent_id text,
  type text default 'all',
  created_at text,
  primary key (user_id, id)
);

create table if not exists public.tags (
  id text not null,
  user_id text not null,
  name text not null,
  color text default '#6366f1',
  primary key (user_id, id)
);

create table if not exists public.prompts (
  id text not null,
  user_id text not null,
  title_ar text not null,
  title_en text not null,
  prompt_text text not null,
  target_provider text default 'groq',
  category_ar text default '',
  category_en text default '',
  created_at text,
  primary key (user_id, id)
);

create table if not exists public.tokens (
  id text not null,
  user_id text not null,
  name text not null,
  provider text not null,
  token_value text not null,
  base_url text,
  model text,
  environment text default 'production',
  notes text,
  is_active boolean default false,
  favorite boolean default false,
  last_verified_at text,
  verified_status text,
  verified_detail text,
  created_at text,
  updated_at text,
  primary key (user_id, id)
);

-- Enable Row Level Security & workspace access policies
alter table public.bookmarks enable row level security;
alter table public.emails enable row level security;
alter table public.folders enable row level security;
alter table public.tags enable row level security;
alter table public.prompts enable row level security;
alter table public.tokens enable row level security;

drop policy if exists "workspace_bookmarks_rw" on public.bookmarks;
create policy "workspace_bookmarks_rw" on public.bookmarks for all using (true) with check (true);

drop policy if exists "workspace_emails_rw" on public.emails;
create policy "workspace_emails_rw" on public.emails for all using (true) with check (true);

drop policy if exists "workspace_folders_rw" on public.folders;
create policy "workspace_folders_rw" on public.folders for all using (true) with check (true);

drop policy if exists "workspace_tags_rw" on public.tags;
create policy "workspace_tags_rw" on public.tags for all using (true) with check (true);

drop policy if exists "workspace_prompts_rw" on public.prompts;
create policy "workspace_prompts_rw" on public.prompts for all using (true) with check (true);

drop policy if exists "workspace_tokens_rw" on public.tokens;
create policy "workspace_tokens_rw" on public.tokens for all using (true) with check (true);

-- Grant table privileges for Supabase API roles (fixes 'permission denied for table')
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on table
  public.bookmarks,
  public.emails,
  public.folders,
  public.tags,
  public.prompts,
  public.tokens
to anon, authenticated, service_role;
`;

async function resolveSupabaseClient(req: Request) {
  const headerUrl = (req.header("x-supabase-url") || "").trim();
  const headerKey = (req.header("x-supabase-key") || "").trim();
  const bodyUrl = typeof req.body?.supabaseUrl === "string" ? req.body.supabaseUrl.trim() : "";
  const bodyKey = typeof req.body?.supabaseKey === "string" ? req.body.supabaseKey.trim() : "";

  const rawUrl = headerUrl || bodyUrl || SERVER_SUPABASE_URL;
  const rawKey = headerKey || bodyKey || SERVER_SUPABASE_KEY;
  const configuredFrom = headerUrl || bodyUrl ? "client" : SERVER_SUPABASE_URL ? "env" : "none";

  if (!rawUrl || !rawKey) {
    return { client: null, url: "", configuredFrom, error: "Supabase URL and API Key are required." };
  }

  const normalizedUrl = rawUrl.replace(/\/+$/, "");
  const safeUrl = await assertSafeExternalUrl(normalizedUrl);
  if (safeUrl.protocol !== "https:") {
    throw new Error("Supabase URL must use HTTPS.");
  }

  const client = createClient(safeUrl.toString().replace(/\/+$/, ""), rawKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });

  return { client, url: safeUrl.toString().replace(/\/+$/, ""), configuredFrom, error: null };
}

function mapAppRowToSupabase(table: SupabaseTableName, row: Record<string, any>, userId: string): Record<string, any> {
  const now = new Date().toISOString();
  const id = String(row?.id || `${table.slice(0, 2)}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`).slice(0, 128);

  if (table === "bookmarks") {
    return {
      id,
      user_id: userId,
      url: String(row.url || ""),
      title: String(row.title || row.url || "Untitled"),
      description: String(row.description || ""),
      category: normalizeCategory(row.category),
      tags: Array.isArray(row.tags) ? row.tags : [],
      favorite: Boolean(row.favorite),
      folder_id: row.folderId || row.folder_id || null,
      is_broken: Boolean(row.isBroken ?? row.is_broken),
      favicon_url: row.faviconUrl || row.favicon_url || null,
      visit_count: Number(row.visitCount ?? row.visit_count ?? 0) || 0,
      created_at: String(row.createdAt || row.created_at || now),
      updated_at: String(row.updatedAt || row.updated_at || now)
    };
  }
  if (table === "emails") {
    const emailStr = String(row.email || "");
    const domain = String(row.domain || emailStr.split("@")[1] || "example.com").toLowerCase();
    return {
      id,
      user_id: userId,
      email: emailStr,
      name: row.name || null,
      domain,
      company: row.company || null,
      category: normalizeCategory(row.category),
      tags: Array.isArray(row.tags) ? row.tags : [],
      favorite: Boolean(row.favorite),
      priority: ["high", "medium", "low"].includes(String(row.priority || "").toLowerCase())
        ? String(row.priority).toLowerCase()
        : "medium",
      folder_id: row.folderId || row.folder_id || null,
      notes: row.notes || null,
      last_contacted: row.lastContacted || row.last_contacted || null,
      communication_count: Number(row.communicationCount ?? row.communication_count ?? 0) || 0,
      verified: Boolean(row.verified),
      is_disposable: Boolean(row.isDisposable ?? row.is_disposable),
      created_at: String(row.createdAt || row.created_at || now),
      updated_at: String(row.updatedAt || row.updated_at || now)
    };
  }
  if (table === "folders") {
    return {
      id,
      user_id: userId,
      name: String(row.name || "Untitled Folder"),
      parent_id: row.parentId ?? row.parent_id ?? null,
      type: ["bookmark", "email", "all"].includes(String(row.type || "")) ? String(row.type) : "all",
      created_at: String(row.createdAt || row.created_at || now)
    };
  }
  if (table === "tags") {
    return {
      id,
      user_id: userId,
      name: String(row.name || "tag"),
      color: String(row.color || "#6366f1")
    };
  }
  if (table === "prompts") {
    return {
      id,
      user_id: userId,
      title_ar: String(row.titleAr || row.title_ar || row.titleEn || "برومبت"),
      title_en: String(row.titleEn || row.title_en || row.titleAr || "Prompt"),
      prompt_text: String(row.promptText || row.prompt_text || ""),
      target_provider: String(row.targetProvider || row.target_provider || "groq"),
      category_ar: String(row.categoryAr || row.category_ar || "عام"),
      category_en: String(row.categoryEn || row.category_en || "General"),
      created_at: String(row.createdAt || row.created_at || now)
    };
  }
  return {
    id,
    user_id: userId,
    name: String(row.name || "API Key"),
    provider: String(row.provider || "custom"),
    token_value: String(row.tokenValue || row.token_value || ""),
    base_url: row.baseUrl || row.base_url || null,
    model: row.model || null,
    environment: ["production", "development", "testing"].includes(String(row.environment || ""))
      ? String(row.environment)
      : "production",
    notes: row.notes || null,
    is_active: Boolean(row.isActive ?? row.is_active),
    favorite: Boolean(row.favorite),
    last_verified_at: row.lastVerifiedAt || row.last_verified_at || null,
    verified_status: row.verifiedStatus || row.verified_status || "untested",
    verified_detail: row.verifiedDetail || row.verified_detail || null,
    created_at: String(row.createdAt || row.created_at || now),
    updated_at: String(row.updatedAt || row.updated_at || now)
  };
}

function mapSupabaseRowToApp(table: SupabaseTableName, row: Record<string, any>): Record<string, any> {
  if (table === "bookmarks") {
    return {
      id: row.id,
      userId: row.user_id,
      url: row.url,
      title: row.title,
      description: row.description || "",
      category: normalizeCategory(row.category),
      tags: Array.isArray(row.tags) ? row.tags : [],
      favorite: Boolean(row.favorite),
      ...(row.folder_id ? { folderId: row.folder_id } : {}),
      isBroken: Boolean(row.is_broken),
      ...(row.favicon_url ? { faviconUrl: row.favicon_url } : {}),
      visitCount: Number(row.visit_count || 0),
      createdAt: row.created_at || new Date().toISOString(),
      updatedAt: row.updated_at || new Date().toISOString()
    };
  }
  if (table === "emails") {
    return {
      id: row.id,
      userId: row.user_id,
      email: row.email,
      ...(row.name ? { name: row.name } : {}),
      domain: row.domain,
      ...(row.company ? { company: row.company } : {}),
      category: normalizeCategory(row.category),
      tags: Array.isArray(row.tags) ? row.tags : [],
      favorite: Boolean(row.favorite),
      priority: row.priority || "medium",
      ...(row.folder_id ? { folderId: row.folder_id } : {}),
      ...(row.notes ? { notes: row.notes } : {}),
      ...(row.last_contacted ? { lastContacted: row.last_contacted } : {}),
      communicationCount: Number(row.communication_count || 0),
      verified: Boolean(row.verified),
      isDisposable: Boolean(row.is_disposable),
      createdAt: row.created_at || new Date().toISOString(),
      updatedAt: row.updated_at || new Date().toISOString()
    };
  }
  if (table === "folders") {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      parentId: row.parent_id ?? null,
      type: row.type || "all",
      createdAt: row.created_at || new Date().toISOString()
    };
  }
  if (table === "tags") {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      color: row.color || "#6366f1"
    };
  }
  if (table === "prompts") {
    return {
      id: row.id,
      titleAr: row.title_ar,
      titleEn: row.title_en,
      promptText: row.prompt_text,
      targetProvider: row.target_provider || "groq",
      categoryAr: row.category_ar || "عام",
      categoryEn: row.category_en || "General",
      createdAt: row.created_at || new Date().toISOString()
    };
  }
  return {
    id: row.id,
    userId: row.user_id,
    name: row.name,
    provider: row.provider,
    tokenValue: row.token_value,
    ...(row.base_url ? { baseUrl: row.base_url } : {}),
    ...(row.model ? { model: row.model } : {}),
    environment: row.environment || "production",
    ...(row.notes ? { notes: row.notes } : {}),
    isActive: Boolean(row.is_active),
    favorite: Boolean(row.favorite),
    ...(row.last_verified_at ? { lastVerifiedAt: row.last_verified_at } : {}),
    ...(row.verified_status ? { verifiedStatus: row.verified_status } : {}),
    ...(row.verified_detail ? { verifiedDetail: row.verified_detail } : {}),
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || new Date().toISOString()
  };
}

app.get("/api/supabase/schema-sql", (_req: Request, res: Response): void => {
  res.json({
    tables: SUPABASE_TABLES,
    sql: SUPABASE_SCHEMA_SQL,
    serverEnvConfigured: Boolean(SERVER_SUPABASE_URL && SERVER_SUPABASE_KEY)
  });
});

app.post("/api/supabase/status", async (req: Request, res: Response): Promise<void> => {
  try {
    const { client, configuredFrom, error } = await resolveSupabaseClient(req);
    if (!client) {
      res.status(200).json({
        connected: false,
        configuredFrom,
        error,
        missingTables: [...SUPABASE_TABLES],
        tables: {}
      });
      return;
    }

    const userId = String(req.body?.userId || "default-user").trim() || "default-user";
    const includeAllUsers = Boolean(req.body?.allUsers);
    const tableStats: Record<string, { exists: boolean; count: number; totalCount?: number; error?: string }> = {};
    const missingTables: string[] = [];

    await Promise.all(
      SUPABASE_TABLES.map(async (tbl) => {
        const baseQuery = client.from(tbl).select("id", { count: "exact", head: true });
        const { count, error: qErr } = includeAllUsers
          ? await baseQuery
          : await baseQuery.eq("user_id", userId);

        if (qErr) {
          const isMissing =
            qErr.code === "42P01" ||
            qErr.code === "PGRST205" ||
            /does not exist|could not find the table/i.test(qErr.message || "");
          if (isMissing) {
            missingTables.push(tbl);
          }
          tableStats[tbl] = {
            exists: !isMissing,
            count: 0,
            error: qErr.message || qErr.code || "Query error"
          };
        } else {
          tableStats[tbl] = {
            exists: true,
            count: count ?? 0
          };
        }
      })
    );

    const okTablesCount = Object.values(tableStats).filter((s) => s.exists && !s.error).length;
    const firstAuthOrPermErr = Object.entries(tableStats).find(
      ([tbl, s]) => Boolean(s.error) && !missingTables.includes(tbl)
    )?.[1]?.error;

    res.json({
      connected: okTablesCount > 0 || (missingTables.length === SUPABASE_TABLES.length && !firstAuthOrPermErr),
      configuredFrom,
      missingTables,
      tables: tableStats,
      ...(firstAuthOrPermErr ? { error: firstAuthOrPermErr } : {})
    });
  } catch (err: any) {
    res.status(400).json({
      connected: false,
      configuredFrom: "error",
      error: err?.message || "Supabase connection check failed",
      missingTables: [...SUPABASE_TABLES],
      tables: {}
    });
  }
});

app.post("/api/supabase/self-test", async (req: Request, res: Response): Promise<void> => {
  try {
    const { client, configuredFrom, error } = await resolveSupabaseClient(req);
    if (!client) {
      res.status(400).json({ ok: false, error: error || "Supabase not configured" });
      return;
    }

    const userId = String(req.body?.userId || "default-user").trim() || "default-user";
    const stamp = Date.now();
    const results: Record<
      string,
      {
        exists: boolean;
        writeOk: boolean;
        readOk: boolean;
        deleteOk: boolean;
        latencyMs: number;
        error?: string;
      }
    > = {};

    const samplePayloadFor = (tbl: SupabaseTableName, testId: string): Record<string, any> => {
      const nowIso = new Date().toISOString();
      if (tbl === "bookmarks") {
        return {
          id: testId,
          url: "https://example.com/supabase-test",
          title: "Supabase Connection Test",
          description: "Temporary automated verification row",
          category: "TECH",
          tags: ["test", "supabase"],
          favorite: false,
          isBroken: false,
          visitCount: 0,
          createdAt: nowIso,
          updatedAt: nowIso
        };
      }
      if (tbl === "emails") {
        return {
          id: testId,
          email: "supabase-test@example.com",
          name: "Supabase Test Contact",
          domain: "example.com",
          company: "TestCo",
          category: "TECH",
          tags: ["test"],
          favorite: false,
          priority: "medium",
          communicationCount: 0,
          verified: true,
          isDisposable: false,
          createdAt: nowIso,
          updatedAt: nowIso
        };
      }
      if (tbl === "folders") {
        return { id: testId, name: "Test Folder", parentId: null, type: "all", createdAt: nowIso };
      }
      if (tbl === "tags") {
        return { id: testId, name: "supabase-test-tag", color: "#10b981" };
      }
      if (tbl === "prompts") {
        return {
          id: testId,
          titleAr: "اختبار اتصال",
          titleEn: "Connection Test",
          promptText: "Test prompt",
          targetProvider: "groq",
          categoryAr: "اختبار",
          categoryEn: "Test",
          createdAt: nowIso
        };
      }
      return {
        id: testId,
        name: "Test Token Row",
        provider: "custom",
        tokenValue: "test-placeholder-token",
        environment: "testing",
        isActive: false,
        favorite: false,
        createdAt: nowIso,
        updatedAt: nowIso
      };
    };

    for (const tbl of SUPABASE_TABLES) {
      const started = Date.now();
      const testId = `smtest-${tbl.slice(0, 3)}-${stamp}`;
      const mapped = mapAppRowToSupabase(tbl, samplePayloadFor(tbl, testId), userId);

      // 1. Write (UPSERT)
      const { error: writeErr } = await client.from(tbl).upsert([mapped], { onConflict: "user_id,id" });
      if (writeErr) {
        const isMissing =
          writeErr.code === "42P01" ||
          writeErr.code === "PGRST205" ||
          /does not exist|could not find the table/i.test(writeErr.message || "");
        results[tbl] = {
          exists: !isMissing,
          writeOk: false,
          readOk: false,
          deleteOk: false,
          latencyMs: Date.now() - started,
          error: writeErr.message || writeErr.code || "Write failed"
        };
        continue;
      }

      // 2. Read back (SELECT)
      const { data: readData, error: readErr } = await client
        .from(tbl)
        .select("*")
        .eq("user_id", userId)
        .eq("id", testId)
        .maybeSingle();

      const readOk = !readErr && Boolean(readData && readData.id === testId);

      // 3. Cleanup Delete (DELETE)
      const { error: delErr } = await client
        .from(tbl)
        .delete()
        .eq("user_id", userId)
        .eq("id", testId);

      const deleteOk = !delErr;
      const errMsg = readErr?.message || delErr?.message;

      results[tbl] = {
        exists: true,
        writeOk: true,
        readOk,
        deleteOk,
        latencyMs: Date.now() - started,
        ...(errMsg ? { error: errMsg } : !readOk ? { error: "Row written but not readable (check SELECT RLS policy)" } : {})
      };
    }

    const allPassed = SUPABASE_TABLES.every(
      (t) => results[t]?.exists && results[t]?.writeOk && results[t]?.readOk && results[t]?.deleteOk
    );

    res.json({
      ok: allPassed,
      configuredFrom,
      checkedAt: new Date().toISOString(),
      results
    });
  } catch (err: any) {
    res.status(400).json({ ok: false, error: err?.message || "Supabase self-test failed" });
  }
});

app.post("/api/supabase/push", async (req: Request, res: Response): Promise<void> => {
  try {
    const { client, error } = await resolveSupabaseClient(req);
    if (!client) {
      res.status(400).json({ error: error || "Supabase not configured" });
      return;
    }

    const userId = String(req.body?.userId || "default-user").trim() || "default-user";
    const incomingTables = req.body?.tables || {};
    const counts: Record<string, number> = {};
    const errors: Record<string, string> = {};

    for (const tbl of SUPABASE_TABLES) {
      const rows = incomingTables[tbl];
      if (!Array.isArray(rows) || rows.length === 0) {
        counts[tbl] = 0;
        continue;
      }

      // Deduplicate by id within the same batch to prevent Postgres ON CONFLICT affecting same row twice
      const dedupedById = new Map<string, Record<string, any>>();
      for (const r of rows) {
        const mappedRow = mapAppRowToSupabase(tbl, r, userId);
        dedupedById.set(mappedRow.id, mappedRow);
      }
      const mapped = Array.from(dedupedById.values());

      const { error: upErr } = await client.from(tbl).upsert(mapped, { onConflict: "user_id,id" });
      if (upErr) {
        errors[tbl] = upErr.message;
        counts[tbl] = 0;
      } else {
        counts[tbl] = mapped.length;
      }
    }

    res.json({
      ok: Object.keys(errors).length === 0,
      counts,
      errors
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || "Supabase push failed" });
  }
});

app.post("/api/supabase/pull", async (req: Request, res: Response): Promise<void> => {
  try {
    const { client, error } = await resolveSupabaseClient(req);
    if (!client) {
      res.status(400).json({ error: error || "Supabase not configured" });
      return;
    }

    const userId = String(req.body?.userId || "default-user").trim() || "default-user";
    const includeAllUsers = Boolean(req.body?.allUsers);
    const requestedTables: SupabaseTableName[] = Array.isArray(req.body?.tableNames)
      ? req.body.tableNames.filter((t: unknown): t is SupabaseTableName => typeof t === "string" && SUPABASE_TABLE_SET.has(t))
      : [...SUPABASE_TABLES];

    const tables: Record<string, any[]> = {};
    const errors: Record<string, string> = {};

    await Promise.all(
      requestedTables.map(async (tbl) => {
        const baseQuery = client.from(tbl).select("*");
        const { data, error: qErr } = includeAllUsers
          ? await baseQuery
          : await baseQuery.eq("user_id", userId);
        if (qErr) {
          errors[tbl] = qErr.message;
          tables[tbl] = [];
        } else {
          tables[tbl] = (data || []).map((row) => mapSupabaseRowToApp(tbl, row));
        }
      })
    );

    res.json({
      ok: Object.keys(errors).length === 0,
      tables,
      errors
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || "Supabase pull failed" });
  }
});

app.post("/api/supabase/save-row", async (req: Request, res: Response): Promise<void> => {
  try {
    const { client, error } = await resolveSupabaseClient(req);
    if (!client) {
      res.status(400).json({ error: error || "Supabase not configured" });
      return;
    }

    const table = String(req.body?.table || "").trim();
    if (!SUPABASE_TABLE_SET.has(table)) {
      res.status(400).json({ error: "Invalid Supabase table name" });
      return;
    }
    const tbl = table as SupabaseTableName;
    const userId = String(req.body?.userId || "default-user").trim() || "default-user";
    const row = req.body?.row;
    if (!row || typeof row !== "object") {
      res.status(400).json({ error: "Row payload is required" });
      return;
    }

    const mapped = mapAppRowToSupabase(tbl, row, userId);
    const { data, error: upErr } = await client
      .from(tbl)
      .upsert([mapped], { onConflict: "user_id,id" })
      .select()
      .single();

    if (upErr) {
      res.status(400).json({ error: upErr.message });
      return;
    }

    res.json({
      ok: true,
      row: mapSupabaseRowToApp(tbl, data || mapped)
    });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || "Supabase save failed" });
  }
});

app.post("/api/supabase/delete-row", async (req: Request, res: Response): Promise<void> => {
  try {
    const { client, error } = await resolveSupabaseClient(req);
    if (!client) {
      res.status(400).json({ error: error || "Supabase not configured" });
      return;
    }

    const table = String(req.body?.table || "").trim();
    const id = String(req.body?.id || "").trim();
    const userId = String(req.body?.userId || "default-user").trim() || "default-user";
    if (!SUPABASE_TABLE_SET.has(table) || !id) {
      res.status(400).json({ error: "Valid table and id are required" });
      return;
    }

    const { error: delErr } = await client.from(table).delete().eq("user_id", userId).eq("id", id);
    if (delErr) {
      res.status(400).json({ error: delErr.message });
      return;
    }

    res.json({ ok: true, id });
  } catch (err: any) {
    res.status(400).json({ error: err?.message || "Supabase delete failed" });
  }
});

// ==========================================
// API ROUTE 7: REAL URL REACHABILITY AUDIT (SSRF-GUARDED)
// ==========================================
app.post("/api/check-urls", async (req: Request, res: Response): Promise<void> => {
  const urls: unknown = req.body?.urls;
  if (!Array.isArray(urls)) {
    res.status(400).json({ error: "urls array is required" });
    return;
  }

  const uniqueUrls = Array.from(
    new Set(urls.filter((u): u is string => typeof u === "string" && u.trim().length > 0))
  ).slice(0, 50);

  const results: Record<
    string,
    { reachable: boolean; status: number | null; latencyMs: number; error?: string }
  > = {};

  await Promise.all(
    uniqueUrls.map(async (rawUrl) => {
      const start = Date.now();
      try {
        const safeUrl = await assertSafeExternalUrl(rawUrl);

        const doProbe = async (method: "HEAD" | "GET") => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6000);
          try {
            return await fetch(safeUrl.toString(), {
              method,
              redirect: "follow",
              signal: controller.signal,
              headers: {
                "User-Agent": "Mozilla/5.0 (compatible; LinkAuditor/1.0)",
                Accept: "text/html,application/xhtml+xml,*/*;q=0.8"
              }
            });
          } finally {
            clearTimeout(timer);
          }
        };

        let response = await doProbe("HEAD");
        if (response.status === 405 || response.status === 403 || response.status === 501) {
          response = await doProbe("GET");
        }

        const latencyMs = Date.now() - start;
        const reachable =
          (response.status >= 200 && response.status < 400) ||
          response.status === 401 ||
          response.status === 403 ||
          response.status === 429;

        results[rawUrl] = {
          reachable,
          status: response.status,
          latencyMs,
          ...(reachable ? {} : { error: `HTTP ${response.status}` })
        };
      } catch (err: any) {
        results[rawUrl] = {
          reachable: false,
          status: null,
          latencyMs: Date.now() - start,
          error: err?.message || "Connection failed"
        };
      }
    })
  );

  res.json({ results });
});

// ==========================================
// API ROUTE 8: REAL TELEMETRY PING
// ==========================================
interface TelemetryTarget {
  id: string;
  name: string;
  url: string;
}

const TELEMETRY_TARGETS: TelemetryTarget[] = [
  {
    id: "groq",
    name: "Groq Cloud AI API",
    url: "https://api.groq.com/openai/v1/models"
  },
  {
    id: "firebase",
    name: "Firebase Firestore API",
    url: "https://firestore.googleapis.com"
  },
  {
    id: "mail-tm",
    name: "Mail.tm Real Temp Mail",
    url: "https://api.mail.tm/domains"
  },
  {
    id: "guerrilla-mail",
    name: "GuerrillaMail Live API",
    url: "https://api.guerrillamail.com/ajax.php?f=get_email_address&lang=en"
  },
  {
    id: "canva-studio",
    name: "Canva Web",
    url: "https://www.canva.com"
  },
  {
    id: "openai",
    name: "OpenAI API Endpoint",
    url: "https://api.openai.com/v1/models"
  },
  {
    id: "github",
    name: "GitHub API",
    url: "https://api.github.com"
  },
  {
    id: "huggingface",
    name: "Hugging Face Hub",
    url: "https://huggingface.co"
  }
];

app.get("/api/telemetry/ping", async (req: Request, res: Response): Promise<void> => {
  const checkedAt = new Date().toISOString();
  const groqConfigured = Boolean(resolveGroqKey(req));
  const targets = await Promise.all(
    TELEMETRY_TARGETS.map(async (target) => {
      const start = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const resp = await fetch(target.url, {
          method: "GET",
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; WorkspaceTelemetry/1.0)",
            Accept: "application/json,text/html,*/*;q=0.8"
          }
        });
        const latencyMs = Date.now() - start;
        return {
          id: target.id,
          name: target.name,
          url: target.url,
          reachable: resp.status < 500,
          status: resp.status,
          latencyMs
        };
      } catch (err: any) {
        return {
          id: target.id,
          name: target.name,
          url: target.url,
          reachable: false,
          status: null,
          latencyMs: Date.now() - start,
          error: err?.message || "Request failed"
        };
      } finally {
        clearTimeout(timer);
      }
    })
  );

  res.json({
    ok: true,
    groqConfigured,
    checkedAt,
    targets
  });
});

// ==========================================
// API ROUTE 9: REAL TEMP MAIL SERVER PROXIES (MAIL.TM + GUERRILLAMAIL)
// ==========================================
const MAILTM_BASE = "https://api.mail.tm";
const GUERRILLA_BASE = "https://api.guerrillamail.com/ajax.php";

async function proxyJsonFetch(url: string, init: RequestInit = {}): Promise<{ status: number; data: any }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const resp = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "SmartWorkspaceTempMail/1.0",
        ...(init.headers || {})
      }
    });
    const text = await resp.text();
    let data: any = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { raw: text };
    }
    return { status: resp.status, data };
  } finally {
    clearTimeout(timer);
  }
}

app.get("/api/temp-mail/mailtm/domains", async (_req: Request, res: Response): Promise<void> => {
  try {
    const { status, data } = await proxyJsonFetch(`${MAILTM_BASE}/domains?page=1`);
    if (status >= 400) {
      res.status(status).json({ error: data?.detail || data?.message || "Failed to fetch Mail.tm domains" });
      return;
    }
    const items = Array.isArray(data) ? data : Array.isArray(data?.["hydra:member"]) ? data["hydra:member"] : [];
    const domains = items
      .filter((d: any) => d?.domain && d?.isActive !== false && !d?.isPrivate)
      .map((d: any) => String(d.domain));
    res.json({ domains });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "Mail.tm unreachable" });
  }
});

app.post("/api/temp-mail/mailtm/register", async (req: Request, res: Response): Promise<void> => {
  const { address, password } = req.body || {};
  if (!address || !password) {
    res.status(400).json({ error: "address and password are required" });
    return;
  }
  try {
    const createRes = await proxyJsonFetch(`${MAILTM_BASE}/accounts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address, password })
    });
    if (createRes.status >= 400) {
      res.status(createRes.status).json({
        error: createRes.data?.detail || createRes.data?.message || "Failed to register Mail.tm account",
        details: createRes.data
      });
      return;
    }

    const tokenRes = await proxyJsonFetch(`${MAILTM_BASE}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address, password })
    });
    if (tokenRes.status >= 400 || !tokenRes.data?.token) {
      res.status(tokenRes.status >= 400 ? tokenRes.status : 502).json({
        error: tokenRes.data?.message || "Account created but token retrieval failed"
      });
      return;
    }

    res.status(201).json({
      account: createRes.data,
      token: tokenRes.data.token
    });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "Mail.tm registration failed" });
  }
});

app.post("/api/temp-mail/mailtm/token", async (req: Request, res: Response): Promise<void> => {
  const { address, password } = req.body || {};
  if (!address || !password) {
    res.status(400).json({ error: "address and password are required" });
    return;
  }
  try {
    const tokenRes = await proxyJsonFetch(`${MAILTM_BASE}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address, password })
    });
    if (tokenRes.status >= 400 || !tokenRes.data?.token) {
      res.status(tokenRes.status >= 400 ? tokenRes.status : 401).json({
        error: tokenRes.data?.message || "Invalid email or password"
      });
      return;
    }
    res.json({
      id: tokenRes.data.id,
      token: tokenRes.data.token
    });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "Mail.tm authentication failed" });
  }
});

app.get("/api/temp-mail/mailtm/messages", async (req: Request, res: Response): Promise<void> => {
  const authHeader = req.headers.authorization || (req.query.token ? `Bearer ${String(req.query.token)}` : "");
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing Authorization Bearer token" });
    return;
  }
  try {
    const { status, data } = await proxyJsonFetch(`${MAILTM_BASE}/messages?page=1`, {
      headers: { Authorization: authHeader }
    });
    if (status >= 400) {
      res.status(status).json({ error: data?.message || data?.detail || "Failed to fetch Mail.tm messages" });
      return;
    }
    const items = Array.isArray(data) ? data : Array.isArray(data?.["hydra:member"]) ? data["hydra:member"] : [];
    res.json({ messages: items });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "Mail.tm messages fetch failed" });
  }
});

app.get("/api/temp-mail/mailtm/messages/:id", async (req: Request, res: Response): Promise<void> => {
  const authHeader = req.headers.authorization || (req.query.token ? `Bearer ${String(req.query.token)}` : "");
  const msgId = req.params.id;
  if (!authHeader.startsWith("Bearer ") || !msgId) {
    res.status(401).json({ error: "Missing Authorization token or message ID" });
    return;
  }
  try {
    const { status, data } = await proxyJsonFetch(`${MAILTM_BASE}/messages/${encodeURIComponent(msgId)}`, {
      headers: { Authorization: authHeader }
    });
    if (status >= 400) {
      res.status(status).json({ error: data?.message || data?.detail || "Failed to fetch Mail.tm message" });
      return;
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "Mail.tm message fetch failed" });
  }
});

app.delete("/api/temp-mail/mailtm/messages/:id", async (req: Request, res: Response): Promise<void> => {
  const authHeader = req.headers.authorization || "";
  const msgId = req.params.id;
  if (!authHeader.startsWith("Bearer ") || !msgId) {
    res.status(401).json({ error: "Missing Authorization token or message ID" });
    return;
  }
  try {
    const { status, data } = await proxyJsonFetch(`${MAILTM_BASE}/messages/${encodeURIComponent(msgId)}`, {
      method: "DELETE",
      headers: { Authorization: authHeader }
    });
    if (status >= 400) {
      res.status(status).json({ error: data?.message || "Failed to delete message" });
      return;
    }
    res.json({ ok: true });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "Mail.tm delete failed" });
  }
});

app.post("/api/temp-mail/guerrilla/init", async (_req: Request, res: Response): Promise<void> => {
  try {
    const { status, data } = await proxyJsonFetch(`${GUERRILLA_BASE}?f=get_email_address&lang=en`);
    if (status >= 400 || !data?.email_addr || !data?.sid_token) {
      res.status(status >= 400 ? status : 502).json({ error: "Failed to initialize GuerrillaMail inbox" });
      return;
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "GuerrillaMail unreachable" });
  }
});

app.post("/api/temp-mail/guerrilla/set-user", async (req: Request, res: Response): Promise<void> => {
  const { email_user, sid_token } = req.body || {};
  if (!email_user || !sid_token) {
    res.status(400).json({ error: "email_user and sid_token are required" });
    return;
  }
  try {
    const url = `${GUERRILLA_BASE}?f=set_email_user&email_user=${encodeURIComponent(String(email_user))}&lang=en&sid_token=${encodeURIComponent(String(sid_token))}`;
    const { status, data } = await proxyJsonFetch(url);
    if (status >= 400 || !data?.email_addr) {
      res.status(status >= 400 ? status : 400).json({ error: "Failed to update GuerrillaMail alias" });
      return;
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "GuerrillaMail set-user failed" });
  }
});

app.get("/api/temp-mail/guerrilla/messages", async (req: Request, res: Response): Promise<void> => {
  const sidToken = req.query.sid_token ? String(req.query.sid_token) : "";
  const offset = req.query.offset ? String(req.query.offset) : "0";
  if (!sidToken) {
    res.status(400).json({ error: "sid_token is required" });
    return;
  }
  try {
    const url = `${GUERRILLA_BASE}?f=get_email_list&offset=${encodeURIComponent(offset)}&sid_token=${encodeURIComponent(sidToken)}`;
    const { status, data } = await proxyJsonFetch(url);
    if (status >= 400) {
      res.status(status).json({ error: "Failed to fetch GuerrillaMail inbox" });
      return;
    }
    res.json({
      list: Array.isArray(data?.list) ? data.list : [],
      count: data?.count ?? 0,
      email: data?.email
    });
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "GuerrillaMail messages fetch failed" });
  }
});

app.get("/api/temp-mail/guerrilla/message", async (req: Request, res: Response): Promise<void> => {
  const sidToken = req.query.sid_token ? String(req.query.sid_token) : "";
  const id = req.query.id ? String(req.query.id) : "";
  if (!sidToken || !id) {
    res.status(400).json({ error: "sid_token and id are required" });
    return;
  }
  try {
    const url = `${GUERRILLA_BASE}?f=fetch_email&email_id=${encodeURIComponent(id)}&sid_token=${encodeURIComponent(sidToken)}`;
    const { status, data } = await proxyJsonFetch(url);
    if (status >= 400) {
      res.status(status).json({ error: "Failed to read GuerrillaMail email" });
      return;
    }
    res.json(data);
  } catch (err: any) {
    res.status(502).json({ error: err?.message || "GuerrillaMail email read failed" });
  }
});

// ==========================================
// API ROUTE 10: BIDIRECTIONAL N8N WORKFLOW INTEGRATION
// ==========================================
const ENV_N8N_WEBHOOK_SECRET = (process.env.N8N_WEBHOOK_SECRET || "").trim();
let runtimeClaimedN8nSecret = "";

function getActiveN8nSecret(): string {
  return ENV_N8N_WEBHOOK_SECRET || runtimeClaimedN8nSecret;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function extractPresentedN8nSecret(req: Request): string {
  const headerSecret = (req.header("x-n8n-secret") || "").trim();
  if (headerSecret) return headerSecret;
  const auth = (req.header("authorization") || "").trim();
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

function verifyN8nInboundAuth(req: Request): { authorized: boolean; error?: string } {
  const active = getActiveN8nSecret();
  if (!active) {
    return {
      authorized: false,
      error: "n8n inbound secret is not configured yet. Claim a secret in the n8n Workflows page or set N8N_WEBHOOK_SECRET."
    };
  }
  const presented = extractPresentedN8nSecret(req);
  if (!presented || !timingSafeEqualString(presented, active)) {
    return { authorized: false, error: "Unauthorized: invalid or missing x-n8n-secret" };
  }
  return { authorized: true };
}

interface N8nQueuedItem {
  id: string;
  type: "bookmark" | "email";
  receivedAt: string;
  sourceWorkflow?: string;
  data: Record<string, any>;
}

const n8nInboundQueue: N8nQueuedItem[] = [];

function enqueueN8nItem(item: N8nQueuedItem): void {
  n8nInboundQueue.push(item);
  if (n8nInboundQueue.length > 200) {
    n8nInboundQueue.splice(0, n8nInboundQueue.length - 200);
  }
}

app.get("/api/n8n/status", (_req: Request, res: Response): void => {
  res.json({
    ok: true,
    hasEnvSecret: Boolean(ENV_N8N_WEBHOOK_SECRET),
    configured: Boolean(getActiveN8nSecret()),
    queueCount: n8nInboundQueue.length
  });
});

app.post("/api/n8n/claim-secret", (req: Request, res: Response): void => {
  if (ENV_N8N_WEBHOOK_SECRET) {
    res.status(403).json({
      error: "Inbound secret is locked by server N8N_WEBHOOK_SECRET environment variable."
    });
    return;
  }

  const nextSecret = String(req.body?.secret || "").trim();
  if (nextSecret.length < 8) {
    res.status(400).json({ error: "Secret must be at least 8 characters long." });
    return;
  }

  if (runtimeClaimedN8nSecret) {
    const currentPresented = String(req.body?.currentSecret || extractPresentedN8nSecret(req) || "").trim();
    if (!currentPresented || !timingSafeEqualString(currentPresented, runtimeClaimedN8nSecret)) {
      res.status(403).json({
        error: "An inbound secret is already active. Provide the current secret to rotate it."
      });
      return;
    }
  }

  runtimeClaimedN8nSecret = nextSecret;
  res.json({ ok: true, configured: true });
});

app.post("/api/n8n/trigger", async (req: Request, res: Response): Promise<void> => {
  const webhookUrl = String(req.body?.webhookUrl || "").trim();
  const method = String(req.body?.method || "POST").toUpperCase() === "GET" ? "GET" : "POST";
  const customHeaders =
    req.body?.headers && typeof req.body.headers === "object" && !Array.isArray(req.body.headers)
      ? req.body.headers
      : {};
  const payload =
    req.body?.payload && typeof req.body.payload === "object" ? req.body.payload : {};

  if (!webhookUrl) {
    res.status(400).json({ error: "webhookUrl is required" });
    return;
  }

  const start = Date.now();
  try {
    const safeUrl = await assertSafeExternalUrl(webhookUrl);
    const forbiddenHeaders = new Set([
      "host",
      "connection",
      "content-length",
      "transfer-encoding",
      "cookie",
      "x-forwarded-for",
      "x-forwarded-host"
    ]);
    const outgoingHeaders: Record<string, string> = {
      Accept: "application/json, text/plain, */*",
      "User-Agent": "SmartWorkspace-n8n-Bridge/1.0"
    };
    for (const [k, v] of Object.entries(customHeaders)) {
      const cleanKey = String(k || "").trim();
      if (!cleanKey || forbiddenHeaders.has(cleanKey.toLowerCase())) continue;
      if (typeof v === "string" && v.trim()) {
        outgoingHeaders[cleanKey] = v.trim();
      }
    }
    if (method === "POST" && !outgoingHeaders["Content-Type"] && !outgoingHeaders["content-type"]) {
      outgoingHeaders["Content-Type"] = "application/json";
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const upstream = await fetch(safeUrl.toString(), {
        method,
        signal: controller.signal,
        headers: outgoingHeaders,
        ...(method === "POST" ? { body: JSON.stringify(payload) } : {})
      });
      const rawText = await upstream.text();
      let responseBody: any = rawText;
      try {
        responseBody = rawText ? JSON.parse(rawText) : {};
      } catch {
        responseBody = rawText;
      }

      res.json({
        ok: upstream.ok,
        status: upstream.status,
        latencyMs: Date.now() - start,
        responseBody
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (err: any) {
    res.status(400).json({
      ok: false,
      status: null,
      latencyMs: Date.now() - start,
      error: err?.message || "Failed to reach n8n webhook"
    });
  }
});

app.get("/api/n8n/queue", (req: Request, res: Response): void => {
  const auth = verifyN8nInboundAuth(req);
  if (!auth.authorized) {
    res.status(401).json({ error: auth.error });
    return;
  }
  res.json({
    ok: true,
    items: n8nInboundQueue
  });
});

app.post("/api/n8n/queue/ack", (req: Request, res: Response): void => {
  const auth = verifyN8nInboundAuth(req);
  if (!auth.authorized) {
    res.status(401).json({ error: auth.error });
    return;
  }
  if (req.body?.clearAll) {
    n8nInboundQueue.splice(0, n8nInboundQueue.length);
    res.json({ ok: true, remaining: 0 });
    return;
  }
  const ids = Array.isArray(req.body?.ids)
    ? new Set(req.body.ids.map((x: unknown) => String(x)))
    : new Set<string>();
  if (ids.size > 0) {
    for (let i = n8nInboundQueue.length - 1; i >= 0; i--) {
      if (ids.has(n8nInboundQueue[i].id)) {
        n8nInboundQueue.splice(i, 1);
      }
    }
  }
  res.json({ ok: true, remaining: n8nInboundQueue.length });
});

app.post("/api/n8n/inbound", async (req: Request, res: Response): Promise<void> => {
  const auth = verifyN8nInboundAuth(req);
  if (!auth.authorized) {
    res.status(401).json({ error: auth.error });
    return;
  }

  const action = String(req.body?.action || "ping").trim().toLowerCase();
  const data = req.body?.data && typeof req.body.data === "object" ? req.body.data : req.body || {};
  const sourceWorkflow = typeof req.body?.workflowName === "string" ? req.body.workflowName.trim() : undefined;
  const userId = String(req.body?.userId || "default-user").trim() || "default-user";

  if (action === "ping") {
    res.json({
      ok: true,
      service: "Smart Workspace Manager n8n Bridge",
      queueCount: n8nInboundQueue.length,
      timestamp: new Date().toISOString()
    });
    return;
  }

  if (action === "analyze-url") {
    const rawUrl = String(data?.url || "").trim();
    if (!rawUrl) {
      res.status(400).json({ error: "data.url is required" });
      return;
    }
    try {
      const parsed = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
      const host = parsed.hostname.replace(/^www\./, "");
      const groqKey = resolveGroqKey(req);
      if (groqKey) {
        const prompt = `Analyze this URL address: "${parsed.toString()}". Return strict JSON with keys: "title", "description", "category" (WORK|STUDY|TECH|ENTERTAINMENT|OTHER), "tags" (array of 3 lowercase strings).`;
        const rawAi = await callGroqChat({
          apiKey: groqKey,
          model: FAST_GROQ_MODEL,
          jsonMode: true,
          messages: [
            { role: "system", content: "You analyze URLs and output valid JSON." },
            { role: "user", content: prompt }
          ]
        });
        const meta = extractJsonObject(rawAi || "{}");
        res.json({
          ok: true,
          metadata: {
            url: parsed.toString(),
            title: meta.title || host,
            description: meta.description || "",
            category: normalizeCategory(meta.category),
            tags: Array.isArray(meta.tags) ? meta.tags : ["n8n"],
            faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
          }
        });
        return;
      }

      const brand = host.split(".")[0] || host;
      res.json({
        ok: true,
        metadata: {
          url: parsed.toString(),
          title: brand.charAt(0).toUpperCase() + brand.slice(1),
          description: `Saved from ${host}`,
          category: "OTHER",
          tags: [brand.toLowerCase(), "n8n"],
          faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
        }
      });
    } catch {
      res.status(400).json({ error: "Invalid URL provided" });
    }
    return;
  }

  if (action === "verify-email") {
    req.body = { email: data?.email || req.body?.email };
    await handleVerifyEmail(req, res);
    return;
  }

  if (action === "push-bookmark") {
    const rawUrl = String(data?.url || "").trim();
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        throw new Error("Unsupported protocol");
      }
    } catch {
      res.status(400).json({ error: "Valid http/https data.url is required" });
      return;
    }

    const host = parsedUrl.hostname.replace(/^www\./, "");
    const now = new Date().toISOString();
    const id = String(data?.id || `n8n-bm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    const itemPayload = {
      id,
      userId,
      url: parsedUrl.toString(),
      title: String(data?.title || host),
      description: String(data?.description || ""),
      category: normalizeCategory(data?.category),
      tags: Array.isArray(data?.tags) ? data.tags.map((x: any) => String(x)) : ["n8n"],
      favorite: Boolean(data?.favorite),
      folderId: typeof data?.folderId === "string" ? data.folderId : undefined,
      isBroken: false,
      faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`,
      visitCount: 0,
      createdAt: now,
      updatedAt: now
    };

    enqueueN8nItem({
      id,
      type: "bookmark",
      receivedAt: now,
      sourceWorkflow,
      data: itemPayload
    });

    let supabaseSynced = false;
    try {
      const { client } = await resolveSupabaseClient(req);
      if (client) {
        const mapped = mapAppRowToSupabase("bookmarks", itemPayload, userId);
        const { error: sbErr } = await client.from("bookmarks").upsert([mapped], { onConflict: "user_id,id" });
        if (!sbErr) supabaseSynced = true;
      }
    } catch {
      // Optional server Supabase sync
    }

    res.status(201).json({
      ok: true,
      queued: true,
      supabaseSynced,
      item: itemPayload
    });
    return;
  }

  if (action === "push-email") {
    const emailStr = String(data?.email || "").trim().toLowerCase();
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
    if (!emailStr || !emailRegex.test(emailStr)) {
      res.status(400).json({ error: "Valid data.email address is required" });
      return;
    }

    const domain = emailStr.split("@")[1] || "example.com";
    const now = new Date().toISOString();
    const id = String(data?.id || `n8n-em-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
    const itemPayload = {
      id,
      userId,
      email: emailStr,
      name: data?.name ? String(data.name) : emailStr.split("@")[0],
      domain,
      company: data?.company ? String(data.company) : domain.split(".")[0].toUpperCase(),
      category: normalizeCategory(data?.category),
      tags: Array.isArray(data?.tags) ? data.tags.map((x: any) => String(x)) : ["n8n"],
      favorite: Boolean(data?.favorite),
      priority: ["high", "medium", "low"].includes(String(data?.priority || "")) ? String(data.priority) : "medium",
      notes: typeof data?.notes === "string" ? data.notes : undefined,
      communicationCount: 0,
      verified: Boolean(data?.verified),
      isDisposable: DISPOSABLE_DOMAINS.has(domain),
      createdAt: now,
      updatedAt: now
    };

    enqueueN8nItem({
      id,
      type: "email",
      receivedAt: now,
      sourceWorkflow,
      data: itemPayload
    });

    let supabaseSynced = false;
    try {
      const { client } = await resolveSupabaseClient(req);
      if (client) {
        const mapped = mapAppRowToSupabase("emails", itemPayload, userId);
        const { error: sbErr } = await client.from("emails").upsert([mapped], { onConflict: "user_id,id" });
        if (!sbErr) supabaseSynced = true;
      }
    } catch {
      // Optional server Supabase sync
    }

    res.status(201).json({
      ok: true,
      queued: true,
      supabaseSynced,
      item: itemPayload
    });
    return;
  }

  if (action === "supabase-pull") {
    try {
      const { client, error } = await resolveSupabaseClient(req);
      if (!client) {
        res.status(400).json({ error: error || "Supabase not configured" });
        return;
      }
      const requestedTables: SupabaseTableName[] = Array.isArray(data?.tableNames)
        ? data.tableNames.filter((t: unknown): t is SupabaseTableName => typeof t === "string" && SUPABASE_TABLE_SET.has(t))
        : ["bookmarks", "emails", "folders", "tags", "prompts"];
      const includeAllUsers = Boolean(data?.allUsers);
      const tables: Record<string, any[]> = {};
      await Promise.all(
        requestedTables.map(async (tbl) => {
          const baseQ = client.from(tbl).select("*");
          const { data: rows } = includeAllUsers ? await baseQ : await baseQ.eq("user_id", userId);
          tables[tbl] = (rows || []).map((r) => mapSupabaseRowToApp(tbl, r));
        })
      );
      res.json({ ok: true, tables });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || "Supabase pull failed" });
    }
    return;
  }

  if (action === "supabase-push") {
    try {
      const { client, error } = await resolveSupabaseClient(req);
      if (!client) {
        res.status(400).json({ error: error || "Supabase not configured" });
        return;
      }
      const tablesObj = data?.tables && typeof data.tables === "object" ? data.tables : {};
      const counts: Record<string, number> = {};
      for (const tbl of SUPABASE_TABLES) {
        const list = tablesObj[tbl];
        if (!Array.isArray(list) || list.length === 0) continue;
        const dedupedMap = new Map<string, Record<string, any>>();
        for (const r of list) {
          const mapped = mapAppRowToSupabase(tbl, r || {}, userId);
          dedupedMap.set(`${mapped.user_id}::${mapped.id}`, mapped);
        }
        const rows = Array.from(dedupedMap.values());
        const { error: upErr } = await client.from(tbl).upsert(rows, { onConflict: "user_id,id" });
        if (!upErr) counts[tbl] = rows.length;
      }
      res.json({ ok: true, counts });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || "Supabase push failed" });
    }
    return;
  }

  res.status(400).json({
    error: `Unsupported n8n inbound action: ${action}. Supported actions: ping, analyze-url, verify-email, push-bookmark, push-email, supabase-pull, supabase-push`
  });
});

// ==========================================
// API ROUTE 11: LIVE WORLD NEWS RSS AGGREGATOR
// ==========================================
interface WorldNewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
}

const WORLD_NEWS_FEEDS: Record<"ar" | "en", { source: string; url: string }[]> = {
  ar: [
    { source: "BBC عربي", url: "https://feeds.bbci.co.uk/arabic/rss.xml" },
    {
      source: "الجزيرة",
      url: "https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f3ef/73d0e1b4-532f-45ef-b135-bfdff8b8cab9"
    }
  ],
  en: [
    { source: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
    { source: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" },
    { source: "NPR World", url: "https://feeds.npr.org/1004/rss.xml" }
  ]
};

const worldNewsCache = new Map<string, { items: WorldNewsItem[]; updatedAt: string; fetchedAt: number }>();

function decodeXmlEntities(input: string): string {
  return input
    .replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCharCode(code) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function parseRssItems(xml: string, source: string, maxItems: number = 10): WorldNewsItem[] {
  const items: WorldNewsItem[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const block of itemMatches) {
    if (items.length >= maxItems) break;
    const titleMatch = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
    const pubMatch = block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i);

    const rawTitle = titleMatch ? decodeXmlEntities(titleMatch[1]) : "";
    const rawLink = linkMatch ? decodeXmlEntities(linkMatch[1]) : "";
    if (!rawTitle || !rawLink) continue;

    try {
      const parsedUrl = new URL(rawLink);
      if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") continue;
      items.push({
        id: `${source}-${items.length}-${crypto.createHash("sha1").update(parsedUrl.toString()).digest("hex").slice(0, 8)}`,
        title: rawTitle,
        url: parsedUrl.toString(),
        source,
        publishedAt: pubMatch ? decodeXmlEntities(pubMatch[1]) : new Date().toISOString()
      });
    } catch {
      continue;
    }
  }

  return items;
}

app.get("/api/news/world", async (req: Request, res: Response): Promise<void> => {
  const lang = String(req.query.lang || "ar").toLowerCase() === "en" ? "en" : "ar";
  const forceRefresh = req.query.refresh === "1";

  const cached = worldNewsCache.get(lang);
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < 10 * 60 * 1000 && cached.items.length > 0) {
    res.json({ ok: true, lang, cached: true, updatedAt: cached.updatedAt, items: cached.items });
    return;
  }

  const feeds = WORLD_NEWS_FEEDS[lang];
  const perFeedResults = await Promise.all(
    feeds.map(async (feed) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const resp = await fetch(feed.url, {
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; SmartWorkspaceNews/1.0)",
            Accept: "application/rss+xml, application/xml, text/xml, */*"
          }
        });
        if (!resp.ok) return [];
        const xml = await resp.text();
        return parseRssItems(xml, feed.source, 10);
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    })
  );

  // Interleave items cleanly across sources so news ticker is varied
  const interleaved: WorldNewsItem[] = [];
  const maxLen = Math.max(0, ...perFeedResults.map((arr) => arr.length));
  for (let i = 0; i < maxLen; i++) {
    for (const arr of perFeedResults) {
      if (arr[i]) interleaved.push(arr[i]);
    }
  }

  const updatedAt = new Date().toISOString();
  if (interleaved.length > 0) {
    worldNewsCache.set(lang, { items: interleaved, updatedAt, fetchedAt: Date.now() });
  }

  res.json({
    ok: interleaved.length > 0,
    lang,
    cached: false,
    updatedAt,
    items: interleaved
  });
});

// ==========================================
// STATIC ASSETS & VITE MIDDLEWARE INTERPOLATOR
// ==========================================
app.all("/api/*", (_req: Request, res: Response) => {
  res.status(404).json({ error: "API route not found" });
});

async function startServer() {
  const isProd =
    process.env.NODE_ENV === "production" ||
    Boolean(process.argv[1]?.endsWith("server.cjs"));

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
    console.log("Vite developer middleware loaded safely.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static server boundaries initialized.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server boots on URL: http://0.0.0.0:${PORT}`);
  });
}

startServer();
