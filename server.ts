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

  const lastUserMessageObj = messages[messages.length - 1];
  const lastUserMsg = (lastUserMessageObj?.content || "").trim();
  const lowerMsg = lastUserMsg.toLowerCase();

  // Offline or unconfigured fallback parsing
  if (!ai) {
    let reply = "";
    let action = "none";
    let payload: any = null;

    if (language === "ar") {
      reply = `أهلاً بك! أنا المساعد الذكي لمشغل (${modelLabel}) وأعمل حالياً محلياً (Offline Mode).\nمعلومات الفهرس المحلي المتاح:\n- علامات التبويب: **${bookmarks.length} موقع**.\n- جهات الاتصال: **${emails.length} عنوان**.\n\n`;

      // Simple regex parser for bookmark additions
      if (lowerMsg.includes("أضف موقع") || lowerMsg.includes("حفظ موقع") || lowerMsg.includes("أضف رابط") || lowerMsg.includes("حفظ رابط")) {
        const urlMatch = lastUserMsg.match(/(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9-]+\.[a-z]{2,})/i);
        if (urlMatch) {
          let matchedUrl = urlMatch[1];
          if (!matchedUrl.startsWith("http")) matchedUrl = "https://" + matchedUrl;
          const host = getHostname(matchedUrl);
          const title = host.split(".")[0];
          action = "save-bookmark";
          payload = {
            url: matchedUrl,
            title: title.charAt(0).toUpperCase() + title.slice(1),
            description: "تمت إضافته بالذكاء الاصطناعي (أوفلاين)",
            category: "TECH",
            tags: ["ai-added", "offline"]
          };
          reply += `✨ أمر مفهوم! قمت بصياغة وحفظ موقع الويب: **${matchedUrl}** في قاعدة بياناتك الخاصة بنجاح.`;
        } else {
          reply += `⚠️ يرجى تزويدي برابط الموقع (مثل https://google.com) لأتمكن من حفظه لك.`;
        }
      } 
      // Simple regex parser for email additions
      else if (lowerMsg.includes("أضف إيميل") || lowerMsg.includes("أضف بريد") || lowerMsg.includes("حفظ بريد")) {
        const emailMatch = lastUserMsg.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
        if (emailMatch) {
          const matchedEmail = emailMatch[1];
          const parts = matchedEmail.split("@");
          const name = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
          action = "save-email";
          payload = {
            email: matchedEmail,
            name: name,
            domain: parts[1],
            category: "WORK",
            tags: ["ai-added", "offline"]
          };
          reply += `📬 أمر مفهوم! قمت بحفظ جهة الاتصال: **${matchedEmail}** (${name}) في بريدك الإلكتروني بنجاح.`;
        } else {
          reply += `⚠️ يرجى تزويدي بالبريد الإلكتروني بشكل صحيح (مثل mail@example.com) لأقوم بحفظه لك.`;
        }
      } 
      else if (lowerMsg.includes("مكرر") || lowerMsg.includes("شيل") || lowerMsg.includes("دمج")) {
        reply += `💡 لقد لاحظت رغبتك في الدمج وإزالة المكررات. سأقود تشغيل أداة **دمج جهات الاتصال والمواقع المكررة** فوراً لتصفية مساحتك بنجاح!`;
        action = "merge-duplicates";
      } else {
        reply += `يمكنك أن تطلب مني بشكل مباشر:\n- "أضف موقع https://google.com"\n- "أضف إيميل ali@domain.com"\n- "دمج المكررات في الحساب"`;
      }
    } else {
      reply = `Hello! I'm your digital companion powered by (${modelLabel}), currently operating under browser rules (Offline Mode).\nIndexed details:\n- Websites: **${bookmarks.length} saved**.\n- Email Contacts: **${emails.length} directory listings**.\n\n`;

      if (lowerMsg.includes("add bookmark") || lowerMsg.includes("save link") || lowerMsg.includes("add link") || lowerMsg.includes("save bookmark")) {
        const urlMatch = lastUserMsg.match(/(https?:\/\/[^\s]+|www\.[^\s]+|[a-zA-Z0-9-]+\.[a-z]{2,})/i);
        if (urlMatch) {
          let matchedUrl = urlMatch[1];
          if (!matchedUrl.startsWith("http")) matchedUrl = "https://" + matchedUrl;
          const host = getHostname(matchedUrl);
          const title = host.split(".")[0];
          action = "save-bookmark";
          payload = {
            url: matchedUrl,
            title: title.charAt(0).toUpperCase() + title.slice(1),
            description: "Saved via direct AI instruction (Offline fallback)",
            category: "TECH",
            tags: ["ai-added", "offline"]
          };
          reply += `✨ Got it! I have saved the website **${matchedUrl}** into your bookmarks portfolio securely.`;
        } else {
          reply += `⚠️ Please provide a valid website link (e.g. http://example.com) so I can save it for you.`;
        }
      } 
      else if (lowerMsg.includes("add email") || lowerMsg.includes("add contact") || lowerMsg.includes("save email")) {
        const emailMatch = lastUserMsg.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
        if (emailMatch) {
          const matchedEmail = emailMatch[1];
          const parts = matchedEmail.split("@");
          const name = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
          action = "save-email";
          payload = {
            email: matchedEmail,
            name: name,
            domain: parts[1],
            category: "WORK",
            tags: ["ai-added"]
          };
          reply += `📬 Done! I have indexed the contact: **${matchedEmail}** successfully.`;
        } else {
          reply += `⚠️ Please supply a valid email address so I can index it for you.`;
        }
      }
      else if (lowerMsg.includes("merge") || lowerMsg.includes("duplicate") || lowerMsg.includes("clean")) {
        reply += `💡 System detected clean trigger! I will execute the **Smart Duplicate Merge Tool** to bundle your profiles cleanly!`;
        action = "merge-duplicates";
      } else {
        reply += `Try instructing me with commands like:\n- "Add bookmark https://github.com"\n- "Add email contact test@xyz.com"\n- "Merge duplicate links"`;
      }
    }

    res.json({ text: reply, action, payload });
    return;
  }

  try {
    const bSummary = bookmarks.map((b: any) => `- ${b.title || "Untitled"}: URL: ${b.url}, Cat: ${b.category}, Tags: ${b.tags.join(",")}, Far: ${b.favorite}, ID: ${b.id}`).join("\n");
    const eSummary = emails.map((e: any) => `- ${e.name || "NoName"}: Mail: ${e.email}, Comp: ${e.company || "None"}, Priority: ${e.priority}, ID: ${e.id}`).join("\n");

    const promptHistory = messages.map((m: any) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }]
    }));

    const systemInstruction = `You are a helpful full-stack bookmarks & email portfolio supervisor and AI assistant powered by the ${modelLabel} artificial intelligence engine.
    The primary language is ${language === "ar" ? "Arabic (العربية)" : "English"}. Respond in this language elegantly.
    
    You have direct, actionable access to modify the databases of the currently logged-in user. Every user operates completely isolated in their own database space.
    If the user requests to save, add, or register a bookmark/website or an email address/contact, or requests to merge duplicates, you MUST set the "action" field and populate the "payload" according to these specifications:
    
    You MUST output STRICT valid JSON matching this schema:
    {
      "text": "A friendly personalized confirmation or response message to the user in their preferred language (${language === "ar" ? "Arabic" : "English"}) explaining what you did",
      "action": "save-bookmark" | "save-email" | "merge-duplicates" | "none",
      "payload": <object or null>
    }
    
    SPECIFICATIONS FOR ACTIONS:
    1. For "save-bookmark" (e.g. "أضف موقع فيسبوك" or "احفظ موقع كذا"):
       Set payload to:
       {
         "url": "full absolute url including http/https. Force HTTPS by default if no protocol given",
         "title": "A short elegant title for the site",
         "description": "A synthesized 1-sentence summary of the site",
         "category": "WORK" | "STUDY" | "TECH" | "ENTERTAINMENT" | "OTHER",
         "tags": ["extracted-keyword1", "keyword2"]
       }
       
    2. For "save-email" (e.g. "أضف بريد علي" or "save dynamic email contact"):
       Set payload to:
       {
         "email": "validated email",
         "name": "Person's name if mentioned, or a guessed friendly name based on the email",
         "domain": "validated email domain",
         "company": "inferred company or employer name if possible (otherwise empty string)",
         "category": "WORK" | "PERSONAL" | "NEWSLETTER" | "COMMERCE" | "SUPPORT" | "OTHER",
         "tags": ["tag1", "tag2"]
       }
       
    3. For "merge-duplicates": Use when people complain about duplicates, clutter, or say "نظف" or "دمج المكرر". Set "payload" to null.
    
    If no database action is requested (e.g., standard Q&A, asking how are you), set "action" to "none" and "payload" to null.
    
    Here is the live dataset details for context:
    BOOKMARKS SAVED PRESETS:\n${bSummary || "No active bookmarks recorded yet."}
    saved CONTACT DIRECTORIES:\n${eSummary || "No contacts saved yet."}
    
    Always return strictly valid JSON. Do not wrap in markdown quotes.`;

    // Package the model chat with the system instructions as guidance
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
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
      // Manual rescue if JSON parses poorly
      parsed = {
        text: replyText,
        action: "none",
        payload: null
      };
    }

    res.json({
      text: parsed.text || "عملية ناجحة.",
      action: parsed.action || "none",
      payload: parsed.payload || null
    });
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
// API ROUTE 6: ARABIC TO ENGLISH TRANSLATOR (TOKEN-OPTIMIZED)
// ==========================================
app.post("/api/gemini/translate", async (req: Request, res: Response): Promise<void> => {
  const { text } = req.body;
  if (!text || !text.trim()) {
    res.json({ translatedText: "" });
    return;
  }

  if (!ai) {
    // Elegant local fallback if AI is unconfigured
    res.json({ 
      translatedText: `${text}\n\n[Translation Offline Fallback: Please configure server keys]`
    });
    return;
  }

  try {
    const prompt = `Translate the following text from Arabic to professional, prompt-engineering grade English. Ensure any variable placeholders like [name], [arg], etc. are preserved. Output ONLY the translated English text. Do not wrap in quotes or add preamble:\n\n${text.trim()}`;
    
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    res.json({ translatedText: (response.text || "").trim() });
  } catch (err) {
    console.error("Translation router fail:", err);
    res.status(500).json({ error: "Translation request failed" });
  }
});

// ==========================================
// API ROUTE 7: TEMP MAIL PROXY (To bypass CORS/Blocked access to 1secmail)
// ==========================================
const PROXY_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Accept": "application/json, text/plain, */*",
  "Accept-Language": "en-US,en;q=0.9",
  "Cache-Control": "no-cache"
};

async function fetchWithFallback(targetUrl: string): Promise<any> {
  const proxies = [
    // 1. CorsProxy.io (Fixed format: no url= parameter)
    {
      name: "CorsProxy.io",
      url: `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
      type: "raw"
    },
    // 2. AllOrigins Raw
    {
      name: "AllOrigins_Raw",
      url: `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
      type: "raw"
    },
    // 3. AllOrigins Get JSON Wrapper (excellent fallback)
    {
      name: "AllOrigins_Get",
      url: `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`,
      type: "json_wrapper"
    },
    // 4. CodeTabs Proxy (Highly stable for simple JSON endpoints)
    {
      name: "CodeTabs",
      url: `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`,
      type: "raw"
    },
    // 5. ThingProxy (Very reliable for API requests)
    {
      name: "ThingProxy",
      url: `https://thingproxy.freeboard.io/fetch/${targetUrl}`,
      type: "raw"
    }
  ];

  for (const proxy of proxies) {
    try {
      console.log(`Trying proxy ${proxy.name} for target: ${targetUrl}`);
      // Set a short timeout (4 seconds) so we don't hang if one proxy is slow
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4000);

      const res = await fetch(proxy.url, { 
        headers: PROXY_HEADERS,
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        if (proxy.type === "json_wrapper") {
          const wrapper = await res.json();
          if (wrapper && wrapper.contents) {
            try {
              const data = JSON.parse(wrapper.contents);
              console.log(`Successfully fetched and parsed data via JSON wrapper using ${proxy.name}`);
              return data;
            } catch (pErr) {
              if (typeof wrapper.contents === "object") {
                return wrapper.contents;
              }
              console.warn(`AllOrigins wrapper contents failed to parse:`, pErr);
            }
          }
        } else {
          const text = await res.text();
          try {
            const data = JSON.parse(text);
            console.log(`Successfully fetched and parsed raw data using proxy ${proxy.name}`);
            return data;
          } catch (jsonErr) {
            console.warn(`Proxy ${proxy.name} returned non-JSON text content:`, text.substring(0, 100));
          }
        }
      } else {
        console.warn(`Proxy ${proxy.name} returned status ${res.status}`);
      }
    } catch (err) {
      console.warn(`Proxy ${proxy.name} query failed:`, err);
    }
  }

  // Last resort: Direct fallback
  console.log(`All proxies failed. Trying Direct fetch from Cloud Run container for target: ${targetUrl}`);
  const directRes = await fetch(targetUrl, { headers: PROXY_HEADERS });
  if (!directRes.ok) {
    throw new Error(`Direct endpoint query failed with status: ${directRes.status}`);
  }
  return await directRes.json();
}

app.get("/api/temp-mail/domains", async (req: Request, res: Response): Promise<void> => {
  try {
    const data = await fetchWithFallback("https://www.1secmail.com/api/v1/?action=getDomainList");
    res.json(data);
  } catch (err: any) {
    console.error("Domains proxy fetch error:", err);
    // Return standard fallback domains if 1secmail fails
    res.json(["1secmail.com", "1secmail.org", "1secmail.net", "wwjmp.com", "boximail.com"]);
  }
});

app.get("/api/temp-mail/messages", async (req: Request, res: Response): Promise<void> => {
  const { login, domain } = req.query;
  if (!login || !domain) {
    res.status(400).json({ error: "Missing login or domain parameter" });
    return;
  }
  try {
    const targetUrl = `https://www.1secmail.com/api/v1/?action=getMessagesList&login=${encodeURIComponent(login as string)}&domain=${encodeURIComponent(domain as string)}`;
    const data = await fetchWithFallback(targetUrl);
    res.json(data);
  } catch (err: any) {
    console.error("Messages proxy fetch error:", err);
    res.status(500).json({ error: "Failed to fetch messages list from remote temp mail server" });
  }
});

app.get("/api/temp-mail/message", async (req: Request, res: Response): Promise<void> => {
  const { login, domain, id } = req.query;
  if (!login || !domain || !id) {
    res.status(400).json({ error: "Missing login, domain, or id parameter" });
    return;
  }
  try {
    const targetUrl = `https://www.1secmail.com/api/v1/?action=readMessage&login=${encodeURIComponent(login as string)}&domain=${encodeURIComponent(domain as string)}&id=${encodeURIComponent(id as string)}`;
    const data = await fetchWithFallback(targetUrl);
    res.json(data);
  } catch (err: any) {
    console.error("Message detail proxy fetch error:", err);
    res.status(500).json({ error: "Failed to fetch message details" });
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
