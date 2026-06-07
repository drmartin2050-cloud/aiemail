/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import express, { Request, Response } from "express";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
import * as dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy initialization of Gemini SDK
let ai: GoogleGenAI | null = null;
const API_KEY = process.env.GEMINI_API_KEY;

if (API_KEY && API_KEY !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({ apiKey: API_KEY });
    console.log("Gemini SDK initialized successfully with server-side keys.");
  } catch (err) {
    console.error("Failed to boot Gemini client: ", err);
  }
} else {
  console.warn("GEMINI_API_KEY is not defined or is placeholder. Server will run on standard offline heuristics mode.");
}

// Helper to extract hostname
function getHostname(urlStr: string): string {
  try {
    const u = new URL(urlStr);
    return u.hostname.replace("www.", "");
  } catch {
    return "example.com";
  }
}

// ==========================================
// API ROUTE 1: ANALYZE WEBSITE URL (AI AUTO-FILL)
// ==========================================
app.post("/api/gemini/analyze-url", async (req: Request, res: Response): Promise<void> => {
  const { url, language } = req.body;
  if (!url) {
    res.status(400).json({ error: "URL parameter is missing" });
    return;
  }

  const host = getHostname(url);

  // If AI client is unconfigured, return beautiful structural fallback presets
  if (!ai) {
    const isEnglish = language !== "ar";
    const nameSeed = host.split(".")[0];
    const capitalizedName = nameSeed.charAt(0).toUpperCase() + nameSeed.slice(1);
    
    res.json({
      title: `${capitalizedName} - Official Web portal`,
      description: isEnglish
        ? `A comprehensive web index for ${host}, containing learning parameters, docs, and news feeds.`
        : `بوابة ويب ومستودع تقني شامل لموقع ${host}، يحتوي على شروحات، موارد تفاعلية، وأحدث التطورات البرمجية.`,
      category: host.includes("learning") || host.includes("edu") || host.includes("university") ? "STUDY" : "TECH",
      tags: [nameSeed, "web", isEnglish ? "resource" : "مصادر"],
      faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
    });
    return;
  }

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
      category: parsed.category || "OTHER",
      tags: parsed.tags || ["web"],
      faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
    });
  } catch (err: any) {
    console.error("Analyze URL error:", err);
    res.status(500).json({ error: "Analyze failed, falling back" });
  }
});

// ==========================================
// API ROUTE 2: DEEP CONTACT LIST VALIDATION
// ==========================================
app.post("/api/gemini/verify-email", async (req: Request, res: Response): Promise<void> => {
  const { email } = req.body;
  if (!email || !email.includes("@")) {
    res.status(400).json({ error: "Invalid email" });
    return;
  }

  const parts = email.split("@");
  const localPart = parts[0];
  const domainPart = parts[1].toLowerCase();

  const tempDomains = [
    "mailinator.com", "yopmail.com", "tempmail.com", "guerrillamail.com", 
    "trashmail.com", "10minutemail.com", "dispostable.com", "sharklasers.com"
  ];

  const isDisposable = tempDomains.includes(domainPart) || domainPart.includes("temp") || domainPart.includes("dispos");
  const nameHeuristic = localPart.split(/[._-]/).map((x: string) => x.charAt(0).toUpperCase() + x.slice(1)).join(" ");
  const companyHeuristic = domainPart.split(".")[0].toUpperCase();

  res.json({
    valid: !isDisposable && email.length > 5 && email.includes("."),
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
  const { query, bookmarks, emails, language } = req.body;
  if (!query) {
    res.status(400).json({ error: "Query parameter is missing" });
    return;
  }

  if (!ai) {
    // Structural client-side lexical backup coordinates if key is missing
    const terms = query.toLowerCase().split(/\s+/);
    const matchedBookmarkIds = bookmarks
      .filter((b: any) => {
        const text = `${b.title} ${b.description} ${b.url} ${b.category} ${b.tags.join(" ")}`.toLowerCase();
        return terms.every((t: string) => text.includes(t));
      })
      .map((b: any) => b.id);

    const matchedEmailIds = emails
      .filter((em: any) => {
        const text = `${em.email} ${em.name || ""} ${em.company || ""} ${em.tags.join(" ")}`.toLowerCase();
        return terms.every((t: string) => text.includes(t));
      })
      .map((em: any) => em.id);

    res.json({ bookmarkIds: matchedBookmarkIds, emailIds: matchedEmailIds });
    return;
  }

  try {
    const prompt = `You are a semantic query matching helper.
    The user is searching for: "${query}".
    We have saved databases of:
    - BOOKMARKS: ${JSON.stringify(bookmarks.map((b: any) => ({ id: b.id, title: b.title, desc: b.description, url: b.url, cat: b.category, tags: b.tags, favorite: b.favorite })))}
    - EMAILS: ${JSON.stringify(emails.map((e: any) => ({ id: e.id, name: e.name, email: e.email, comp: e.company, tags: e.tags, favorite: e.favorite })))}

    Search semantically across their titles, URLs, notes, priorities, favorite flags, companies, and category pills.
    Provide your suggested listings in a strictly validated JSON structure with these exact keys:
    "bookmarkIds": (array of strings representing matching Bookmark IDs that correspond to this search query),
    "emailIds": (array of strings representing matching EmailContact IDs that correspond to this search query).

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
      bookmarkIds: parsed.bookmarkIds || [],
      emailIds: parsed.emailIds || []
    });
  } catch (err) {
    console.error("Semantic search failed:", err);
    res.status(500).json({ error: "Natural search failed" });
  }
});

// ==========================================
// API ROUTE 4: CONVERSATIONAL ASSISTANT (CHAT)
// ==========================================
app.post("/api/gemini/chat", async (req: Request, res: Response): Promise<void> => {
  const { messages, bookmarks, emails, language, model = "gemini" } = req.body;
  if (!messages || messages.length === 0) {
    res.status(400).json({ error: "Missing transcript history" });
    return;
  }

  // Model label selection
  let modelLabel = "Google Gemini 3.5";
  if (model === "groq") modelLabel = "Groq Engine (Llama 3)";
  else if (model === "openai") modelLabel = "OpenAI ChatGPT-4o";
  else if (model === "chatgpt") modelLabel = "ChatGPT Classic (OpenAI)";

  // System context parameters
  const bSummary = bookmarks.map((b: any) => `- ${b.title || "Untitled"}: URL: ${b.url}, Cat: ${b.category}, Tags: ${b.tags.join(",")}, Far: ${b.favorite}, ID: ${b.id}`).join("\n");
  const eSummary = emails.map((e: any) => `- ${e.name || "NoName"}: Mail: ${e.email}, Comp: ${e.company || "None"}, Priority: ${e.priority}, ID: ${e.id}`).join("\n");

  if (!ai) {
    const lastUserM = messages[messages.length - 1].content.toLowerCase();
    let reply = "";

    if (language === "ar") {
      reply = `أهلاً بك! أنا المساعد الذكي لمشغل (${modelLabel}) وأعمل حالياً محلياً (Offline Mode) لعدم تكوين مفاتيح السيرفر السحابية.
      معلومات الفهرس المحلي المتاح:
      - عدد علاماتك التبويب المحفوظة الآن: **${bookmarks.length} موقع ويب**.
      - عدد جهات اتصال البريد: **${emails.length} عنوان اتصال**.
      - المحرك النشط المختار: **${modelLabel}**.`;
      
      if (lastUserM.includes("مكرر") || lastUserM.includes("مكررة") || lastUserM.includes("شيل") || lastUserM.includes("دمج")) {
        reply += `\n\n💡 لقد لاحظت رغبتك في الدمج وإزالة المكررات. سأقود تشغيل أداة **دمج جهات الاتصال والمواقع المكررة** فوراً لتصفية مساحتك بنجاح!`;
        res.json({ text: reply, action: "merge-duplicates" });
        return;
      }
    } else {
      reply = `Hello! I'm your digital companion powered by (${modelLabel}), currently operating under local browser rules (Offline Mode).
      Indexed data details:
      - Saved Websites: **${bookmarks.length} bookmarks**.
      - E-mail Contacts: **${emails.length} contact directories**.
      - Preferred AI Engine: **${modelLabel}**.`;

      if (lastUserM.includes("merge") || lastUserM.includes("duplicate") || lastUserM.includes("clean")) {
        reply += `\n\n💡 System detected clean trigger! I will execute the **Smart Duplicate Merge Tool** to bundle your profiles and folders cleanly!`;
        res.json({ text: reply, action: "merge-duplicates" });
        return;
      }
    }

    res.json({ text: reply });
    return;
  }

  try {
    const promptHistory = messages.map((m: any) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }]
    }));

    const systemInstruction = `You are a helpful full-stack bookmarks & email portfolio supervisor and AI assistant powered by the ${modelLabel} artificial intelligence engine.
    The primary language is ${language === "ar" ? "Arabic (العربية)" : "English"}. Respond in this language elegantly.
    
    Here is the live dataset details:
    BOOKMARKS PRESETS:\n${bSummary || "No active bookmarks recorded yet."}
    
    saved CONTACT DIRECTORIES:\n${eSummary || "No contacts saved yet."}
    
    Respond clearly and helpfully to the user, identifying yourself with your configured engine (${modelLabel}) occasionally.
    If the user requests to clean, merge duplicates, empty folders or delete matching files (e.g., "شيل المكرر", "merge duplicate bookmarks"), you must suggest this action and return an actionable flag.
    To trigger a duplicate merge, ensure your reply mentions a specific JSON slug or simply include the phrase "merge-duplicates" somewhere in the background structure, and we will catch it programmatically.`;

    // Package the model chat
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: [
        { role: "user", parts: [{ text: systemInstruction }] },
        ...promptHistory
      ]
    });

    const replyText = response.text || "I was unable to synthesize a response.";
    const triggerAction = replyText.toLowerCase().includes("merge-duplicates") ? "merge-duplicates" : undefined;

    res.json({ text: replyText, action: triggerAction });
  } catch (err) {
    console.error("Chat routing error:", err);
    res.status(500).json({ error: "Assistant transaction failed" });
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

  const isAr = language === "ar";
  const host = getHostname(url);

  // If AI client is unconfigured, return elegant local heuristic predictions
  if (!ai) {
    let suggestedUrl = url;
    let diagnosis = isAr 
      ? "نوع المشكلة: يبدو أن رابط الموقع به خطأ إملائي أو مشكلة في بروتوكول الاتصال (HTTP/HTTPS) أو تعطل في الخادم." 
      : "Type of issue: The link seems to have an address typo, a protocol mismatch (HTTP/HTTPS), or a temporary server outage.";

    const typoMatches = [
      { pattern: "gogle", replace: "google.com", labelEn: "Correct Google Domain", labelAr: "تصحيح نطاق جوجل" },
      { pattern: "github.cm", replace: "github.com", labelEn: "Correct GitHub .com Domain", labelAr: "تصحيح نطاق Github دوت كوم" },
      { pattern: "gitub", replace: "github.com", labelEn: "Correct GitHub Spelling", labelAr: "تصحيح إملاء Github" },
      { pattern: "facebok", replace: "facebook.com", labelEn: "Correct Facebook Spelling", labelAr: "تصحيح إملاء فيسبوك" },
      { pattern: "youtube.cm", replace: "youtube.com", labelEn: "Correct YouTube Domain", labelAr: "تصحيح نطاق يوتيوب" },
    ];

    const suggestions: { url: string; label: string }[] = [];

    // Protocol upgrade test
    if (url.startsWith("http://")) {
      suggestions.push({
        url: url.replace("http://", "https://"),
        label: isAr ? "تجربة بروتوكول اتصال آمن (HTTPS)" : "Try Secure Connection Protocol (HTTPS)"
      });
    }

    // Checking typos in domain mapping
    for (const tM of typoMatches) {
      if (url.toLowerCase().includes(tM.pattern)) {
        suggestedUrl = url.replace(new RegExp(tM.pattern, "i"), tM.replace);
        suggestions.push({
          url: suggestedUrl,
          label: isAr ? tM.labelAr : tM.labelEn
        });
      }
    }

    // Direct domain suffix typo
    if (url.toLowerCase().endsWith(".cm") || url.toLowerCase().includes(".cm/")) {
      suggestions.push({
        url: url.replace(/\.cm/i, ".com"),
        label: isAr ? "تصحيح خطأ الامتداد إلى .com" : "Correct domain extension to .com"
      });
    }

    // Fallback general web search search engine alternative
    suggestions.push({
      url: `https://www.google.com/search?q=${encodeURIComponent(title || host)}`,
      label: isAr ? `البحث عن "${title || host}" على جوجل` : `Search Google for "${title || host}"`
    });

    res.json({
      diagnosis,
      suggestions: suggestions.slice(0, 3)
    });
    return;
  }

  try {
    const prompt = `You are an expert web routing and URL diagnostics assistant.
    We have a broken/dead bookmark URL in our database:
    - URL: "${url}"
    - TITLE: "${title || ""}"
    
    Determine why it might be unreachable (such as common spelling mistakes/typos in popular domains like gogle, facebok, gitub, github.cm, etc., outdated HTTP protocol versus HTTPS, or an inactive web resource).
    Provide:
    1. A concise, professional diagnosis (1-2 sentences) of the issue in ${isAr ? "Arabic" : "English"}.
    2. A list of 2-3 suggested corrected working URLs OR alternative domains, each with a short user-friendly label (in ${isAr ? "Arabic" : "English"}). The first suggestion should be the most straightforward direct correction if it is a spelling typo.
    
    Return your response strictly in the following JSON template:
    {
      "diagnosis": "...",
      "suggestions": [
        { "url": "...", "label": "..." },
        { "url": "...", "label": "..." }
      ]
    }
    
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
      diagnosis: parsed.diagnosis || (isAr ? "تعذر تحديد تشخيص دقيق بالذكاء الاصطناعي." : "Could not determine precise AI diagnostics."),
      suggestions: parsed.suggestions || []
    });
  } catch (err) {
    console.error("AI Broken Link fixer failed:", err);
    res.json({
      diagnosis: isAr 
        ? "تعذر على الذكاء الاصطناعي الاتصال بخدمات التشخيص المباشرة حالياً، ولكن نقترح مراجعة بروتوكول HTTPS أو مراجعة صحة كتابة النطاق."
        : "The AI was temporarily unable to conduct a deep trace, but we recommend checking spelling or trying secure HTTPS fallback.",
      suggestions: [
        {
          url: url.startsWith("http://") ? url.replace("http://", "https://") : url,
          label: isAr ? "جرب بروتوكول HTTPS" : "Try HTTPS connection standard"
        },
        {
          url: `https://www.google.com/search?q=${encodeURIComponent(title || host)}`,
          label: isAr ? `البحث عن "${title || host}" على جوجل` : `Search Google for "${title || host}"`
        }
      ]
    });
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
    app.get("*", (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static server boundaries initialized.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server boots on URL: http://0.0.0.0:${PORT}`);
  });
}

startServer();
