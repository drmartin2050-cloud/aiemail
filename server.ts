/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import express, { Request, Response } from "express";
import path from "path";
import dns from "dns/promises";
import net from "net";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import * as dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json({ limit: "2mb" }));

const PORT = 3000;

// Lazy initialization of Gemini SDK
let ai: GoogleGenAI | null = null;
const API_KEY = process.env.GEMINI_API_KEY;

if (API_KEY && API_KEY !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({ apiKey: API_KEY });
    console.log("Gemini SDK initialized successfully with server-side keys.");
  } catch (err) {
    console.error("Failed to boot Gemini client:", err);
  }
} else {
  console.warn("GEMINI_API_KEY is not defined or is placeholder.");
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
app.get("/api/health", (_req: Request, res: Response): void => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(ai),
    timestamp: new Date().toISOString()
  });
});

// ==========================================
// API ROUTE 1: ANALYZE WEBSITE URL (AI AUTO-FILL)
// ==========================================
app.post("/api/gemini/analyze-url", async (req: Request, res: Response): Promise<void> => {
  const { url, language } = req.body;
  if (!url) {
    res.status(400).json({ error: "URL parameter is missing" });
    return;
  }
  if (!ai) {
    res.status(503).json({ error: "GEMINI_API_KEY is not configured on server." });
    return;
  }

  const host = getHostname(url);

  try {
    const prompt = `Analyze this URL address: "${url}".
Suggest appropriate metadata for a bookmarks manager in perfect JSON format with these exact keys:
"title": (string, concise page title in ${language === "ar" ? "Arabic" : "English"}),
"description": (string, brief meta description summarizing why to visit in ${language === "ar" ? "Arabic" : "English"}),
"category": (string, strictly must be one of: "WORK", "STUDY", "TECH", "ENTERTAINMENT", "OTHER"),
"tags": (array of strings, 3-4 lowercase keyword tags matching this site).
Return ONLY raw JSON block. No markdown wrapper.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const textResult = response.text || "{}";
    const parsed = JSON.parse(textResult.trim());

    res.json({
      title: parsed.title || `${host} Bookmark`,
      description: parsed.description || "Synthesized bookmark link summary.",
      category: normalizeCategory(parsed.category),
      tags: Array.isArray(parsed.tags) ? parsed.tags : ["web"],
      faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
    });
  } catch (err: any) {
    console.error("Analyze URL error:", err);
    res.status(500).json({ error: err?.message || "Analyze failed" });
  }
});

// ==========================================
// API ROUTE 2: REAL EMAIL SYNTAX + DNS MX VERIFICATION
// ==========================================
app.post("/api/gemini/verify-email", async (req: Request, res: Response): Promise<void> => {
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
});

// ==========================================
// API ROUTE 3: NATURAL LANGUAGE SEARCH
// ==========================================
app.post("/api/gemini/natural-search", async (req: Request, res: Response): Promise<void> => {
  const { query, bookmarks = [], emails = [] } = req.body;
  if (!query) {
    res.status(400).json({ error: "Query parameter is missing" });
    return;
  }
  if (!ai) {
    res.status(503).json({ error: "GEMINI_API_KEY is not configured on server." });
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

Return ONLY raw JSON, do not wrap in markdown quotes.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const raw = response.text || "{}";
    const parsed = JSON.parse(raw.trim());
    res.json({
      bookmarkIds: Array.isArray(parsed.bookmarkIds) ? parsed.bookmarkIds : [],
      emailIds: Array.isArray(parsed.emailIds) ? parsed.emailIds : []
    });
  } catch (err: any) {
    console.error("Semantic search failed:", err);
    res.status(500).json({ error: err?.message || "Natural search failed" });
  }
});

// ==========================================
// API ROUTE 4: CONVERSATIONAL ASSISTANT (CHAT)
// ==========================================
app.post("/api/gemini/chat", async (req: Request, res: Response): Promise<void> => {
  const { messages, bookmarks = [], emails = [], language, model = "gemini" } = req.body;
  if (!messages || !Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "Missing transcript history" });
    return;
  }
  if (!ai) {
    res.status(503).json({ error: "GEMINI_API_KEY is not configured on server." });
    return;
  }

  const conciseMode = model === "gemini-concise";
  const modelLabel = conciseMode ? "Gemini 2.5 Flash (Concise)" : "Gemini 2.5 Flash";

  try {
    const bSummary = bookmarks
      .map((b: any) => `- ${b.title || "Untitled"}: URL: ${b.url}, Cat: ${b.category}, Tags: ${(b.tags || []).join(",")}, Fav: ${b.favorite}, ID: ${b.id}`)
      .join("\n");
    const eSummary = emails
      .map((e: any) => `- ${e.name || "NoName"}: Mail: ${e.email}, Comp: ${e.company || "None"}, Priority: ${e.priority}, ID: ${e.id}`)
      .join("\n");

    const promptHistory = messages.map((m: any) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }]
    }));

    const systemInstruction = `You are a helpful full-stack bookmarks & email portfolio supervisor powered by ${modelLabel}.
The primary language is ${language === "ar" ? "Arabic (العربية)" : "English"}. Respond in this language clearly.${conciseMode ? " Keep responses extra brief (1-2 sentences)." : ""}

You MUST output STRICT valid JSON matching this schema:
{
  "text": "Confirmation or response message to the user in ${language === "ar" ? "Arabic" : "English"}",
  "action": "save-bookmark" | "save-email" | "merge-duplicates" | "none",
  "payload": <object or null>
}

SPECIFICATIONS FOR ACTIONS:
1. For "save-bookmark":
   {
     "url": "full absolute url including https:// if omitted",
     "title": "Short title for the site",
     "description": "1-sentence summary of the site",
     "category": "WORK" | "STUDY" | "TECH" | "ENTERTAINMENT" | "OTHER",
     "tags": ["keyword1", "keyword2"]
   }

2. For "save-email":
   {
     "email": "validated email",
     "name": "Person name or friendly alias",
     "domain": "email domain",
     "company": "inferred company or empty string",
     "category": "WORK" | "STUDY" | "TECH" | "ENTERTAINMENT" | "OTHER",
     "tags": ["tag1", "tag2"]
   }

3. For "merge-duplicates": set "payload" to null.
4. For standard Q&A: set "action" to "none" and "payload" to null.

BOOKMARKS DATASET:\n${bSummary || "No active bookmarks recorded yet."}
CONTACTS DATASET:\n${eSummary || "No contacts saved yet."}

Always return strictly valid JSON.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        { role: "user", parts: [{ text: systemInstruction }] },
        ...promptHistory
      ],
      config: {
        responseMimeType: "application/json"
      }
    });

    const replyText = (response.text || "{}").trim();
    let parsed: any = {};
    try {
      parsed = JSON.parse(replyText);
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
      payload: parsed.payload || null
    });
  } catch (err: any) {
    console.error("Chat routing error:", err);
    res.status(500).json({ error: err?.message || "Assistant transaction failed" });
  }
});

// ==========================================
// API ROUTE 5: INTELLIGENT BROKEN URL FIXER
// ==========================================
app.post("/api/gemini/fix-broken-url", async (req: Request, res: Response): Promise<void> => {
  const { url, title, language } = req.body;
  if (!url) {
    res.status(400).json({ error: "URL parameter is missing" });
    return;
  }
  if (!ai) {
    res.status(503).json({ error: "GEMINI_API_KEY is not configured on server." });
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

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const raw = response.text || "{}";
    const parsed = JSON.parse(raw.trim());

    res.json({
      diagnosis: parsed.diagnosis || (isAr ? "تعذر تحديد تشخيص دقيق." : "Could not determine diagnosis."),
      suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : []
    });
  } catch (err: any) {
    console.error("AI Broken Link fixer failed:", err);
    res.status(500).json({ error: err?.message || "URL fixer failed" });
  }
});

// ==========================================
// API ROUTE 6: ARABIC TO ENGLISH TRANSLATOR
// ==========================================
app.post("/api/gemini/translate", async (req: Request, res: Response): Promise<void> => {
  const { text } = req.body;
  if (!text || !text.trim()) {
    res.json({ translatedText: "" });
    return;
  }
  if (!ai) {
    res.status(503).json({ error: "GEMINI_API_KEY is not configured on server." });
    return;
  }

  try {
    const prompt = `Translate the following text from Arabic to professional, prompt-engineering grade English. Ensure variable placeholders like [name], [arg] are preserved. Output ONLY the translated English text:\n\n${text.trim()}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt
    });

    res.json({ translatedText: (response.text || "").trim() });
  } catch (err: any) {
    console.error("Translation router fail:", err);
    res.status(500).json({ error: err?.message || "Translation request failed" });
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
    id: "google-ai",
    name: "Google Gemini API",
    url: "https://generativelanguage.googleapis.com/$discovery/rest?version=v1beta"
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
    id: "groq",
    name: "Groq Cloud",
    url: "https://api.groq.com"
  },
  {
    id: "huggingface",
    name: "Hugging Face Hub",
    url: "https://huggingface.co"
  }
];

app.get("/api/telemetry/ping", async (_req: Request, res: Response): Promise<void> => {
  const checkedAt = new Date().toISOString();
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
    geminiConfigured: Boolean(ai),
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
// STATIC ASSETS & VITE MIDDLEWARE INTERPOLATOR
// ==========================================
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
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
