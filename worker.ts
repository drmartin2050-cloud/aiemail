/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Env {
  ASSETS: {
    fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  };
  GROQ_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  N8N_WEBHOOK_SECRET?: string;
  N8N_INBOUND_SECRET?: string;
  APP_URL?: string;
}

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODELS_URL = "https://api.groq.com/openai/v1/models";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-120b";
const FAST_GROQ_MODEL = "openai/gpt-oss-20b";
const GROQ_FREE_FALLBACK_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "allam-2-7b"
];

const VALID_CATEGORIES = new Set(["WORK", "STUDY", "TECH", "ENTERTAINMENT", "OTHER"]);
const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "yopmail.com",
  "temp-mail.org",
  "tempmail.com",
  "throwawaymail.com",
  "10minutemail.com",
  "trashmail.com",
  "sharklasers.com",
  "getnada.com",
  "mohmal.com",
  "maildrop.cc",
  "1secmail.com",
  "1secmail.org",
  "1secmail.net"
]);

const SUPABASE_TABLES = ["bookmarks", "emails", "folders", "tags", "prompts", "tokens"] as const;
type SupabaseTableName = (typeof SUPABASE_TABLES)[number];
const SUPABASE_TABLE_SET = new Set<string>(SUPABASE_TABLES);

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

alter table public.bookmarks enable row level security;
alter table public.emails enable row level security;
alter table public.folders enable row level security;
alter table public.tags enable row level security;
alter table public.prompts enable row level security;
alter table public.tokens enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant all privileges on table public.bookmarks, public.emails, public.folders, public.tags, public.prompts, public.tokens to anon, authenticated, service_role;

drop policy if exists "Allow workspace API access" on public.bookmarks;
create policy "Allow workspace API access" on public.bookmarks for all using (true) with check (true);
drop policy if exists "Allow workspace API access" on public.emails;
create policy "Allow workspace API access" on public.emails for all using (true) with check (true);
drop policy if exists "Allow workspace API access" on public.folders;
create policy "Allow workspace API access" on public.folders for all using (true) with check (true);
drop policy if exists "Allow workspace API access" on public.tags;
create policy "Allow workspace API access" on public.tags for all using (true) with check (true);
drop policy if exists "Allow workspace API access" on public.prompts;
create policy "Allow workspace API access" on public.prompts for all using (true) with check (true);
drop policy if exists "Allow workspace API access" on public.tokens;
create policy "Allow workspace API access" on public.tokens for all using (true) with check (true);
`;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

async function readJsonBody(request: Request): Promise<Record<string, any>> {
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === "object" ? (parsed as Record<string, any>) : {};
  } catch {
    return {};
  }
}

function getHostname(urlStr: string): string {
  try {
    return new URL(urlStr).hostname.replace(/^www\./, "");
  } catch {
    return "example.com";
  }
}

function normalizeCategory(raw: unknown): string {
  const upper = String(raw || "").trim().toUpperCase();
  if (VALID_CATEGORIES.has(upper)) return upper;
  if (upper === "PERSONAL" || upper === "NEWSLETTER" || upper === "COMMERCE" || upper === "SUPPORT") {
    return "WORK";
  }
  return "OTHER";
}

function isDisallowedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    lower === "localhost" ||
    lower === "0.0.0.0" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower === "::1" ||
    lower.startsWith("fe80:") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd")
  ) {
    return true;
  }
  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return true;
    }
  }
  return false;
}

function assertSafeExternalUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS protocols are permitted");
  }
  if (isDisallowedHostname(parsed.hostname)) {
    throw new Error("Private or internal network targets are blocked");
  }
  return parsed;
}

function resolveGroqKey(request: Request, env: Env): string {
  const headerKey = (request.headers.get("x-groq-api-key") || "").trim();
  if (headerKey && headerKey !== "MY_GROQ_API_KEY") return headerKey;
  const envKey = (env.GROQ_API_KEY || "").trim();
  return envKey && envKey !== "MY_GROQ_API_KEY" ? envKey : "";
}

function isNonChatModel(modelId: string): boolean {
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

function resolveGroqModel(requested?: string, headerModel?: string | null): string {
  const candidate = String(requested || "").trim() || String(headerModel || "").trim();
  const m = candidate.toLowerCase();
  if (!m || m === "auto" || m === "groq-70b" || m === "gpt-oss-120b" || m === "groq-120b") {
    return DEFAULT_GROQ_MODEL;
  }
  if (m === "gpt-oss-20b" || m === "groq-20b" || m === "concise" || m === "gemini-concise") {
    return FAST_GROQ_MODEL;
  }
  if (m === "groq-8b" || m === "llama-3.1-8b" || m === "llama-3.1-8b-instant") {
    return "llama-3.1-8b-instant";
  }
  if (m === "qwen3" || m === "qwen/qwen3.8-27b") {
    return "qwen/qwen3.8-27b";
  }
  if (!isNonChatModel(candidate)) return candidate;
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
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first !== -1 && last > first) {
      return JSON.parse(cleaned.slice(first, last + 1));
    }
    throw new Error("Invalid JSON returned by Groq model");
  }
}

async function callGroqChat(opts: {
  apiKey: string;
  model?: string;
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ content: string; modelUsed: string }> {
  const primary = resolveGroqModel(opts.model);
  const queue = [primary, ...GROQ_FREE_FALLBACK_MODELS.filter((m) => m !== primary)];
  let lastError: any = null;

  for (const candidate of queue) {
    try {
      const payload: Record<string, any> = {
        model: candidate,
        messages: opts.messages,
        temperature: opts.temperature ?? 0.25,
        max_tokens: opts.maxTokens ?? 1500
      };
      if (opts.jsonMode) payload.response_format = { type: "json_object" };

      const resp = await fetch(GROQ_CHAT_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${opts.apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      const data: any = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        const msg = data?.error?.message || data?.message || `Groq HTTP ${resp.status}`;
        if (resp.status === 401 || msg.toLowerCase().includes("invalid api key")) {
          const e: any = new Error(msg);
          e.statusCode = 401;
          throw e;
        }
        const e: any = new Error(msg);
        e.statusCode = resp.status;
        lastError = e;
        continue;
      }
      return {
        content: String(data?.choices?.[0]?.message?.content || ""),
        modelUsed: candidate
      };
    } catch (err: any) {
      if (err?.statusCode === 401) throw err;
      lastError = err;
    }
  }
  throw lastError || new Error("Groq request failed");
}

function resolveSupabaseCreds(request: Request, env: Env, body: Record<string, any>) {
  const rawUrl = String(body.supabaseUrl || request.headers.get("x-supabase-url") || env.SUPABASE_URL || "").trim();
  const rawKey = String(
    body.supabaseKey ||
      request.headers.get("x-supabase-key") ||
      env.SUPABASE_SERVICE_ROLE_KEY ||
      env.SUPABASE_ANON_KEY ||
      ""
  ).trim();
  const configuredFrom =
    body.supabaseUrl || request.headers.get("x-supabase-url")
      ? "vault"
      : env.SUPABASE_URL
      ? "env"
      : "none";
  if (!rawUrl || !rawKey) {
    return { url: "", key: "", configuredFrom, error: "Supabase URL and API Key are not configured yet." };
  }
  const cleanUrl = rawUrl.replace(/\/+$/, "");
  assertSafeExternalUrl(cleanUrl);
  return { url: cleanUrl, key: rawKey, configuredFrom, error: null as string | null };
}

async function supabaseRest(
  url: string,
  key: string,
  path: string,
  init: RequestInit = {}
): Promise<{ status: number; ok: boolean; data: any; error: string | null }> {
  const resp = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init.headers || {})
    }
  });
  const text = await resp.text();
  let parsed: any = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  if (!resp.ok) {
    const errMsg = parsed?.message || parsed?.hint || parsed?.error || `HTTP ${resp.status}`;
    return { status: resp.status, ok: false, data: parsed, error: String(errMsg) };
  }
  return { status: resp.status, ok: true, data: parsed, error: null };
}

function mapAppRowToSupabase(table: SupabaseTableName, row: Record<string, any>, userId: string) {
  const now = new Date().toISOString();
  const id = String(row.id || `${table.slice(0, 2)}-${Math.random().toString(36).slice(2, 10)}`);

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

function mapSupabaseRowToApp(table: SupabaseTableName, row: Record<string, any>) {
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

function parseRssItems(xml: string, source: string, maxItems = 10) {
  const items: { id: string; title: string; url: string; source: string; publishedAt: string }[] = [];
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  for (const block of blocks) {
    if (items.length >= maxItems) break;
    const titleMatch = block.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = block.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
    const pubMatch = block.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i);
    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : "";
    const link = linkMatch ? decodeXmlEntities(linkMatch[1]) : "";
    if (!title || !link) continue;
    try {
      const u = new URL(link);
      if (u.protocol !== "http:" && u.protocol !== "https:") continue;
      items.push({
        id: `${source}-${items.length}-${Math.random().toString(36).slice(2, 8)}`,
        title,
        url: u.toString(),
        source,
        publishedAt: pubMatch ? decodeXmlEntities(pubMatch[1]) : new Date().toISOString()
      });
    } catch {
      continue;
    }
  }
  return items;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (!pathname.startsWith("/api/")) {
      return env.ASSETS.fetch(request);
    }

    try {
      // 1. Health & AI Status
      if (pathname === "/api/health" || pathname === "/api/ai/status") {
        const groqKey = resolveGroqKey(request, env);
        return json({
          ok: true,
          runtime: "cloudflare-worker",
          provider: "groq",
          defaultModel: DEFAULT_GROQ_MODEL,
          fastModel: FAST_GROQ_MODEL,
          fallbackModels: GROQ_FREE_FALLBACK_MODELS,
          groqConfigured: Boolean(groqKey),
          serverEnvConfigured: Boolean((env.GROQ_API_KEY || "").trim()),
          timestamp: new Date().toISOString()
        });
      }

      if (pathname === "/api/ai/models") {
        const groqKey = resolveGroqKey(request, env);
        if (!groqKey) {
          return json({
            ok: true,
            live: false,
            defaultModel: DEFAULT_GROQ_MODEL,
            models: GROQ_FREE_FALLBACK_MODELS
          });
        }
        const resp = await fetch(GROQ_MODELS_URL, {
          headers: { Authorization: `Bearer ${groqKey}`, Accept: "application/json" }
        });
        if (!resp.ok) {
          return json({ ok: true, live: false, defaultModel: DEFAULT_GROQ_MODEL, models: GROQ_FREE_FALLBACK_MODELS });
        }
        const payload: any = await resp.json().catch(() => ({}));
        const live = Array.isArray(payload?.data)
          ? payload.data.map((m: any) => String(m?.id || "").trim()).filter((id: string) => id && !isNonChatModel(id))
          : [];
        return json({
          ok: true,
          live: live.length > 0,
          defaultModel: DEFAULT_GROQ_MODEL,
          models: live.length > 0 ? live : GROQ_FREE_FALLBACK_MODELS
        });
      }

      // 2. AI Analyze URL
      if (pathname === "/api/ai/analyze-url" || pathname === "/api/gemini/analyze-url") {
        const body = await readJsonBody(request);
        if (!body.url) return json({ error: "URL parameter is missing" }, 400);
        const groqKey = resolveGroqKey(request, env);
        if (!groqKey) return json({ error: "GROQ_API_KEY is not configured." }, 503);
        const host = getHostname(String(body.url));
        const { content } = await callGroqChat({
          apiKey: groqKey,
          model: resolveGroqModel(undefined, request.headers.get("x-groq-model")),
          jsonMode: true,
          messages: [
            { role: "system", content: "You are a precise bookmark metadata analyzer. Always reply in valid JSON." },
            {
              role: "user",
              content: `Analyze URL "${body.url}". Return JSON with keys "title", "description", "category" ("WORK"|"STUDY"|"TECH"|"ENTERTAINMENT"|"OTHER"), and "tags" (array) in ${body.language === "ar" ? "Arabic" : "English"}.`
            }
          ]
        });
        const parsed = extractJsonObject(content || "{}");
        return json({
          title: parsed.title || `${host} Bookmark`,
          description: parsed.description || "Synthesized bookmark link summary.",
          category: normalizeCategory(parsed.category),
          tags: Array.isArray(parsed.tags) ? parsed.tags : ["web"],
          faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
        });
      }

      // 3. AI Chat
      if (pathname === "/api/ai/chat" || pathname === "/api/gemini/chat") {
        const body = await readJsonBody(request);
        const {
          messages,
          bookmarks = [],
          emails = [],
          folders = [],
          tags = [],
          prompts = [],
          tokens = [],
          language = "ar",
          model = "auto",
          systemPromptOverride
        } = body;
        if (!Array.isArray(messages) || messages.length === 0) {
          return json({ error: "Missing transcript history" }, 400);
        }
        const groqKey = resolveGroqKey(request, env);
        if (!groqKey) return json({ error: "GROQ_API_KEY is not configured." }, 503);

        const bSummary = bookmarks
          .map((b: any) => `- ${b.title || "Untitled"}: URL: ${b.url}, Cat: ${b.category}, FolderId: ${b.folderId || "none"}, ID: ${b.id}`)
          .join("\n");
        const eSummary = emails
          .map((e: any) => `- ${e.name || "NoName"}: Mail: ${e.email}, Comp: ${e.company || "None"}, FolderId: ${e.folderId || "none"}, ID: ${e.id}`)
          .join("\n");
        const fSummary = Array.isArray(folders)
          ? folders.map((f: any) => `- ${f.name} (ID: ${f.id}, Type: ${f.type})`).join("\n")
          : "";

        const baseSys =
          typeof systemPromptOverride === "string" && systemPromptOverride.trim()
            ? systemPromptOverride.trim()
            : `You are a full-capability Smart Workspace AI Controller. Output STRICT JSON: { "text": "...", "action": "save-bookmark"|"save-email"|"save-token"|"create-folder"|"create-tag"|"save-prompt"|"delete-bookmark"|"delete-email"|"move-to-folder"|"search-workspace"|"merge-duplicates"|"delete-broken-links"|"audit-links"|"navigate"|"none", "payload": object|null }.`;

        const sys = `${baseSys}\nReply in ${language === "ar" ? "Arabic (العربية)" : "English"}.\nBOOKMARKS:\n${
          bSummary || "None"
        }\nCONTACTS:\n${eSummary || "None"}\nFOLDERS:\n${fSummary || "None"}\nTAGS: ${JSON.stringify(tags)}\nPROMPTS: ${JSON.stringify(prompts)}\nTOKENS: ${JSON.stringify(tokens)}`;

        const { content, modelUsed } = await callGroqChat({
          apiKey: groqKey,
          model: resolveGroqModel(model, request.headers.get("x-groq-model")),
          jsonMode: true,
          messages: [
            { role: "system", content: sys },
            ...messages.map((m: any) => ({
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
        return json({
          text: parsed.text || (language === "ar" ? "تمت العملية بنجاح." : "Completed."),
          action: parsed.action || "none",
          payload: parsed.payload || null,
          modelUsed
        });
      }

      // 4. AI Natural Search / Fix URL / Translate
      if (pathname === "/api/ai/natural-search" || pathname === "/api/gemini/natural-search") {
        const body = await readJsonBody(request);
        const groqKey = resolveGroqKey(request, env);
        if (!groqKey) return json({ error: "GROQ_API_KEY is not configured." }, 503);
        const { content } = await callGroqChat({
          apiKey: groqKey,
          model: FAST_GROQ_MODEL,
          jsonMode: true,
          messages: [
            { role: "system", content: "Return strictly JSON with keys bookmarkIds and emailIds." },
            {
              role: "user",
              content: `Query: "${body.query || ""}"\nBookmarks: ${JSON.stringify(body.bookmarks || [])}\nEmails: ${JSON.stringify(body.emails || [])}`
            }
          ]
        });
        const parsed = extractJsonObject(content || "{}");
        return json({
          bookmarkIds: Array.isArray(parsed.bookmarkIds) ? parsed.bookmarkIds : [],
          emailIds: Array.isArray(parsed.emailIds) ? parsed.emailIds : []
        });
      }

      if (pathname === "/api/ai/fix-broken-url" || pathname === "/api/gemini/fix-broken-url") {
        const body = await readJsonBody(request);
        const groqKey = resolveGroqKey(request, env);
        if (!groqKey) return json({ error: "GROQ_API_KEY is not configured." }, 503);
        const isAr = body.language === "ar";
        const { content } = await callGroqChat({
          apiKey: groqKey,
          model: resolveGroqModel(undefined, request.headers.get("x-groq-model")),
          jsonMode: true,
          messages: [
            { role: "system", content: "You diagnose broken URLs and output valid JSON only." },
            {
              role: "user",
              content: `Broken URL: "${body.url}", Title: "${body.title || ""}". Return JSON { "diagnosis": "in ${
                isAr ? "Arabic" : "English"
              }", "suggestions": [{ "url": "https://...", "label": "..." }] }`
            }
          ]
        });
        const parsed = extractJsonObject(content || "{}");
        return json({
          diagnosis: parsed.diagnosis || "",
          suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : []
        });
      }

      if (pathname === "/api/ai/translate" || pathname === "/api/gemini/translate") {
        const body = await readJsonBody(request);
        if (!String(body.text || "").trim()) return json({ translatedText: "" });
        const groqKey = resolveGroqKey(request, env);
        if (!groqKey) return json({ error: "GROQ_API_KEY is not configured." }, 503);
        const { content } = await callGroqChat({
          apiKey: groqKey,
          model: FAST_GROQ_MODEL,
          jsonMode: false,
          messages: [
            { role: "system", content: "Translate from Arabic to prompt-engineering English. Output ONLY translated text." },
            { role: "user", content: String(body.text).trim() }
          ]
        });
        return json({ translatedText: content.trim() });
      }

      // 5. Email Verification via DNS-over-HTTPS
      if (pathname === "/api/ai/verify-email" || pathname === "/api/gemini/verify-email") {
        const body = await readJsonBody(request);
        const trimmed = String(body.email || "").trim();
        const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
        if (!trimmed || !emailRegex.test(trimmed)) {
          return json({ valid: false, hasMx: false, mxRecords: [], isDisposable: false, domain: "", company: "" }, 400);
        }
        const [localPart, rawDomain] = trimmed.split("@");
        const domainPart = rawDomain.toLowerCase();
        const isDisposable = DISPOSABLE_DOMAINS.has(domainPart) || domainPart.includes("tempmail");
        let mxRecords: { exchange: string; priority: number }[] = [];
        try {
          const doh = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domainPart)}&type=MX`);
          const dohJson: any = await doh.json().catch(() => ({}));
          if (Array.isArray(dohJson?.Answer)) {
            mxRecords = dohJson.Answer.map((a: any) => {
              const parts = String(a?.data || "").trim().split(/\s+/);
              return { priority: Number(parts[0]) || 10, exchange: (parts[1] || "").replace(/\.$/, "") };
            }).filter((x: any) => x.exchange);
          }
        } catch {
          mxRecords = [];
        }
        const hasMx = mxRecords.length > 0;
        return json({
          valid: hasMx && !isDisposable,
          hasMx,
          mxRecords,
          isDisposable,
          company: domainPart.split(".")[0].toUpperCase(),
          domain: domainPart,
          nameHeuristic: localPart
            .split(/[._-]+/)
            .filter(Boolean)
            .map((x) => x.charAt(0).toUpperCase() + x.slice(1))
            .join(" ")
        });
      }

      // 6. Token Verification
      if (pathname === "/api/tokens/verify") {
        const body = await readJsonBody(request);
        const provider = String(body.provider || "custom").toLowerCase();
        const tokenValue = String(body.tokenValue || "").trim();
        const baseUrl = typeof body.baseUrl === "string" ? body.baseUrl.trim() : "";
        if (!tokenValue) return json({ valid: false, status: 400, detail: "Token value is required" }, 400);

        let targetUrl = "";
        const headers: Record<string, string> = { Accept: "application/json", "User-Agent": "SmartWorkspaceVerifier/1.0" };
        if (provider === "groq") {
          targetUrl = `${(baseUrl || "https://api.groq.com/openai/v1").replace(/\/+$/, "")}/models`;
          headers.Authorization = `Bearer ${tokenValue}`;
        } else if (provider === "openai") {
          targetUrl = `${(baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "")}/models`;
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
          if (!baseUrl) return json({ valid: false, status: 400, detail: "Supabase Base URL required" }, 400);
          targetUrl = `${baseUrl.replace(/\/+$/, "")}/rest/v1/`;
          headers.apikey = tokenValue;
          headers.Authorization = `Bearer ${tokenValue}`;
        } else if (baseUrl) {
          targetUrl = baseUrl;
          headers.Authorization = `Bearer ${tokenValue}`;
        } else {
          return json({ valid: false, status: 400, detail: "Provide a Base URL to verify" }, 400);
        }

        const safeUrl = assertSafeExternalUrl(targetUrl);
        const upstream = await fetch(safeUrl.toString(), { headers });
        const payload: any = await upstream.json().catch(() => ({}));
        if (upstream.ok) {
          const count = Array.isArray(payload?.data) ? payload.data.length : undefined;
          return json({
            valid: true,
            status: upstream.status,
            detail: count !== undefined ? `Verified (${count} models accessible)` : `HTTP ${upstream.status} OK`,
            checkedAt: new Date().toISOString()
          });
        }
        return json({
          valid: false,
          status: upstream.status,
          detail: String(payload?.error?.message || payload?.message || `HTTP ${upstream.status}`),
          checkedAt: new Date().toISOString()
        });
      }

      // 7. Supabase REST Endpoints
      if (pathname === "/api/supabase/schema-sql") {
        return json({
          tables: SUPABASE_TABLES,
          sql: SUPABASE_SCHEMA_SQL,
          serverEnvConfigured: Boolean(env.SUPABASE_URL && (env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_ANON_KEY))
        });
      }

      if (pathname === "/api/supabase/status") {
        const body = await readJsonBody(request);
        const creds = resolveSupabaseCreds(request, env, body);
        if (creds.error) {
          return json({ connected: false, configuredFrom: creds.configuredFrom, missingTables: [], tables: {}, error: creds.error });
        }
        const userId = String(body.userId || "default-user");
        const allUsers = Boolean(body.allUsers);
        const tables: Record<string, { exists: boolean; count: number; error?: string }> = {};
        const missingTables: string[] = [];

        await Promise.all(
          SUPABASE_TABLES.map(async (tbl) => {
            const q = allUsers ? `${tbl}?select=id` : `${tbl}?select=id&user_id=eq.${encodeURIComponent(userId)}`;
            const res = await supabaseRest(creds.url, creds.key, q, {
              headers: { Prefer: "count=exact" }
            });
            if (!res.ok) {
              missingTables.push(tbl);
              tables[tbl] = { exists: false, count: 0, error: res.error || "Table missing" };
            } else {
              tables[tbl] = { exists: true, count: Array.isArray(res.data) ? res.data.length : 0 };
            }
          })
        );
        return json({ connected: true, configuredFrom: creds.configuredFrom, missingTables, tables });
      }

      if (pathname === "/api/supabase/self-test") {
        const body = await readJsonBody(request);
        const creds = resolveSupabaseCreds(request, env, body);
        if (creds.error) return json({ ok: false, error: creds.error, results: {} }, 400);
        const userId = String(body.userId || "default-user");
        const results: Record<string, any> = {};
        let allPassed = true;

        await Promise.all(
          SUPABASE_TABLES.map(async (tbl) => {
            const testId = `selftest-${tbl}-${Date.now().toString(36)}`;
            const row = mapAppRowToSupabase(
              tbl,
              { id: testId, url: "https://example.com", title: "SelfTest", email: "selftest@example.com", name: "SelfTest", provider: "custom", tokenValue: "ok", promptText: "ok" },
              userId
            );
            const up = await supabaseRest(creds.url, creds.key, `${tbl}?on_conflict=user_id,id`, {
              method: "POST",
              headers: { Prefer: "resolution=merge-duplicates" },
              body: JSON.stringify(row)
            });
            if (!up.ok) {
              allPassed = false;
              results[tbl] = { write: false, read: false, delete: false, error: up.error };
              return;
            }
            const rd = await supabaseRest(creds.url, creds.key, `${tbl}?select=id&user_id=eq.${encodeURIComponent(userId)}&id=eq.${encodeURIComponent(testId)}`);
            const readOk = rd.ok && Array.isArray(rd.data) && rd.data.some((r: any) => r.id === testId);
            const dl = await supabaseRest(creds.url, creds.key, `${tbl}?user_id=eq.${encodeURIComponent(userId)}&id=eq.${encodeURIComponent(testId)}`, {
              method: "DELETE"
            });
            if (!readOk || !dl.ok) allPassed = false;
            results[tbl] = { write: true, read: readOk, delete: dl.ok, error: dl.error || undefined };
          })
        );
        return json({ ok: allPassed, checkedAt: new Date().toISOString(), results });
      }

      if (pathname === "/api/supabase/push") {
        const body = await readJsonBody(request);
        const creds = resolveSupabaseCreds(request, env, body);
        if (creds.error) return json({ ok: false, error: creds.error }, 400);
        const userId = String(body.userId || "default-user");
        const tablesPayload = body.tables || {};
        const counts: Record<string, number> = {};
        const errors: Record<string, string> = {};

        for (const tbl of SUPABASE_TABLES) {
          const list = tablesPayload[tbl];
          if (!Array.isArray(list) || list.length === 0) {
            counts[tbl] = 0;
            continue;
          }
          const rows = list.map((r: any) => mapAppRowToSupabase(tbl, r || {}, userId));
          const res = await supabaseRest(creds.url, creds.key, `${tbl}?on_conflict=user_id,id`, {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify(rows)
          });
          if (!res.ok) errors[tbl] = res.error || "Upsert failed";
          else counts[tbl] = rows.length;
        }
        return json({ ok: Object.keys(errors).length === 0, counts, errors });
      }

      if (pathname === "/api/supabase/pull") {
        const body = await readJsonBody(request);
        const creds = resolveSupabaseCreds(request, env, body);
        if (creds.error) return json({ ok: false, error: creds.error }, 400);
        const userId = String(body.userId || "default-user");
        const allUsers = Boolean(body.allUsers);
        const reqTables: SupabaseTableName[] = Array.isArray(body.tableNames)
          ? body.tableNames.filter((t: string) => SUPABASE_TABLE_SET.has(t))
          : [...SUPABASE_TABLES];
        const tables: Record<string, any[]> = {};
        const errors: Record<string, string> = {};

        await Promise.all(
          reqTables.map(async (tbl) => {
            const q = allUsers ? `${tbl}?select=*` : `${tbl}?select=*&user_id=eq.${encodeURIComponent(userId)}`;
            const res = await supabaseRest(creds.url, creds.key, q);
            if (!res.ok) {
              errors[tbl] = res.error || "Select failed";
              tables[tbl] = [];
            } else {
              tables[tbl] = (Array.isArray(res.data) ? res.data : []).map((r: any) => mapSupabaseRowToApp(tbl, r));
            }
          })
        );
        return json({ ok: Object.keys(errors).length === 0, tables, errors });
      }

      if (pathname === "/api/supabase/save-row" || pathname === "/api/supabase/delete-row") {
        const body = await readJsonBody(request);
        const creds = resolveSupabaseCreds(request, env, body);
        if (creds.error) return json({ ok: false, error: creds.error }, 400);
        const table = String(body.table || "");
        if (!SUPABASE_TABLE_SET.has(table)) return json({ ok: false, error: "Invalid table name" }, 400);
        const userId = String(body.userId || "default-user");

        if (pathname.endsWith("/save-row")) {
          const mapped = mapAppRowToSupabase(table as SupabaseTableName, body.row || {}, userId);
          const res = await supabaseRest(creds.url, creds.key, `${table}?on_conflict=user_id,id`, {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify(mapped)
          });
          if (!res.ok) return json({ ok: false, error: res.error }, 400);
          return json({ ok: true, row: mapSupabaseRowToApp(table as SupabaseTableName, mapped) });
        } else {
          const rowId = String(body.id || "");
          if (!rowId) return json({ ok: false, error: "Row ID required" }, 400);
          const res = await supabaseRest(
            creds.url,
            creds.key,
            `${table}?user_id=eq.${encodeURIComponent(userId)}&id=eq.${encodeURIComponent(rowId)}`,
            { method: "DELETE" }
          );
          if (!res.ok) return json({ ok: false, error: res.error }, 400);
          return json({ ok: true });
        }
      }

      // 8. Check URLs & Telemetry Ping
      if (pathname === "/api/check-urls") {
        const body = await readJsonBody(request);
        const urls = Array.isArray(body.urls) ? body.urls.slice(0, 50) : [];
        const results: Record<string, { reachable: boolean; status: number | null; error?: string }> = {};
        await Promise.all(
          urls.map(async (u: unknown) => {
            if (typeof u !== "string" || !u.trim()) return;
            try {
              const safe = assertSafeExternalUrl(u);
              const resp = await fetch(safe.toString(), { method: "HEAD" });
              results[u] = { reachable: resp.status < 400 || resp.status === 405, status: resp.status };
            } catch (err: any) {
              results[u] = { reachable: false, status: null, error: err?.message || "Unreachable" };
            }
          })
        );
        return json({ results });
      }

      if (pathname === "/api/telemetry/ping") {
        const groqConfigured = Boolean(resolveGroqKey(request, env));
        const targetsList = [
          { id: "groq", name: "Groq Cloud AI API", url: "https://api.groq.com/openai/v1/models" },
          { id: "firebase", name: "Firebase Firestore API", url: "https://firestore.googleapis.com" },
          { id: "mail-tm", name: "Mail.tm Real Temp Mail", url: "https://api.mail.tm/domains" },
          { id: "github", name: "GitHub API", url: "https://api.github.com" },
          { id: "huggingface", name: "Hugging Face Hub", url: "https://huggingface.co" }
        ];
        const targets = await Promise.all(
          targetsList.map(async (t) => {
            const start = Date.now();
            try {
              const resp = await fetch(t.url, { headers: { "User-Agent": "SmartWorkspaceTelemetry/1.0" } });
              return { ...t, reachable: resp.status < 500, status: resp.status, latencyMs: Date.now() - start };
            } catch (err: any) {
              return { ...t, reachable: false, status: null, latencyMs: Date.now() - start, error: err?.message };
            }
          })
        );
        return json({ ok: true, groqConfigured, checkedAt: new Date().toISOString(), targets });
      }

      // 9. Temp Mail Proxies
      if (pathname === "/api/temp-mail/mailtm/domains") {
        const r = await fetch("https://api.mail.tm/domains", { headers: { Accept: "application/json" } });
        return json(await r.json().catch(() => ({})), r.status);
      }
      if (pathname === "/api/temp-mail/mailtm/register") {
        const body = await readJsonBody(request);
        const r = await fetch("https://api.mail.tm/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(body)
        });
        return json(await r.json().catch(() => ({})), r.status);
      }
      if (pathname === "/api/temp-mail/mailtm/token") {
        const body = await readJsonBody(request);
        const r = await fetch("https://api.mail.tm/token", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(body)
        });
        return json(await r.json().catch(() => ({})), r.status);
      }
      if (pathname.startsWith("/api/temp-mail/mailtm/messages")) {
        const auth = request.headers.get("authorization") || "";
        const suffix = pathname.replace("/api/temp-mail/mailtm/messages", "");
        const r = await fetch(`https://api.mail.tm/messages${suffix}`, {
          method: request.method,
          headers: { Authorization: auth, Accept: "application/json" }
        });
        if (r.status === 204) return json({ ok: true }, 200);
        return json(await r.json().catch(() => ({})), r.status);
      }

      // 10. n8n Status & Outbound Webhook Trigger
      if (pathname === "/api/n8n/status") {
        const hasSecret = Boolean((env.N8N_WEBHOOK_SECRET || env.N8N_INBOUND_SECRET || "").trim());
        return json({
          ok: true,
          runtime: "cloudflare-worker",
          hasEnvSecret: hasSecret,
          configured: hasSecret,
          queueCount: 0
        });
      }

      if (pathname === "/api/n8n/trigger") {
        const body = await readJsonBody(request);
        const safeUrl = assertSafeExternalUrl(String(body.webhookUrl || ""));
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (body.authHeaderName && body.authHeaderValue) {
          headers[String(body.authHeaderName)] = String(body.authHeaderValue);
        }
        const upstream = await fetch(safeUrl.toString(), {
          method: "POST",
          headers,
          body: JSON.stringify({ event: body.event || "manual.test", payload: body.payload || {}, sentAt: new Date().toISOString() })
        });
        return json({ ok: upstream.ok, status: upstream.status, responseBody: (await upstream.text()).slice(0, 1000) });
      }

      // 11. World News RSS Aggregator
      if (pathname === "/api/news/world") {
        const lang = url.searchParams.get("lang") === "en" ? "en" : "ar";
        const feeds =
          lang === "en"
            ? [
                { source: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
                { source: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" },
                { source: "NPR World", url: "https://feeds.npr.org/1004/rss.xml" }
              ]
            : [
                { source: "BBC عربي", url: "https://feeds.bbci.co.uk/arabic/rss.xml" },
                {
                  source: "الجزيرة",
                  url: "https://www.aljazeera.net/aljazeerarss/a7c186be-1baa-4bd4-9d80-a84db769f3ef/73d0e1b4-532f-45ef-b135-bfdff8b8cab9"
                }
              ];
        const perFeed = await Promise.all(
          feeds.map(async (f) => {
            try {
              const r = await fetch(f.url, { headers: { "User-Agent": "SmartWorkspaceNews/1.0" } });
              if (!r.ok) return [];
              return parseRssItems(await r.text(), f.source, 10);
            } catch {
              return [];
            }
          })
        );
        const items: any[] = [];
        const maxLen = Math.max(0, ...perFeed.map((a) => a.length));
        for (let i = 0; i < maxLen; i++) {
          for (const arr of perFeed) if (arr[i]) items.push(arr[i]);
        }
        return json({ ok: items.length > 0, lang, cached: false, updatedAt: new Date().toISOString(), items });
      }

      return json({ error: "API route not found" }, 404);
    } catch (err: any) {
      return json({ error: err?.message || "Worker internal error" }, 500);
    }
  }
};
