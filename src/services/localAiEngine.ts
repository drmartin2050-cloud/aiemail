/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AIPrompt, ApiToken, Bookmark, CategoryType, EmailContact, Folder, Tag } from "../types";
import { normalizeHttpUrl, deriveReadableTitleFromUrl, buildFaviconForUrl } from "./db";

export const LOCAL_BUILTIN_MODEL_ID = "local-builtin";

const TECH_KEYWORDS = [
  "github", "gitlab", "stackoverflow", "vercel", "netlify", "supabase", "firebase",
  "n8n", "docker", "kubernetes", "react", "vite", "typescript", "javascript", "python",
  "groq", "openai", "anthropic", "huggingface", "cloudflare", "aws", "azure", "npm",
  "mdn", "developer", "docs", "api", "code", "dev", "ai", "ml", "linux", "ubuntu",
  "برمجة", "تقنية", "كود", "مطور", "ذكاء", "أتمتة", "سيرفر", "موقع", "تطبيق", "واجهة"
];

const STUDY_KEYWORDS = [
  "coursera", "udemy", "edx", "khan", "mit", "stanford", "arxiv", "scholar",
  "wikipedia", "duolingo", "codecademy", "freecodecamp", "w3schools", "learn",
  "course", "tutorial", "study", "academy", "edu", "university", "book", "pdf",
  "دراسة", "تعليم", "كورس", "دورة", "جامعة", "بحث", "مقال", "كتاب", "شرح"
];

const ENTERTAINMENT_KEYWORDS = [
  "youtube", "netflix", "twitch", "spotify", "soundcloud", "shahid", "tiktok",
  "instagram", "reddit", "twitter", "x.com", "steam", "epicgames", "imdb", "anime",
  "music", "video", "game", "movie", "stream", "facebook",
  "ترفيه", "فيديو", "أغاني", "موسيقى", "فيلم", "مسلسل", "ألعاب", "يوتيوب"
];

const WORK_KEYWORDS = [
  "notion", "slack", "trello", "asana", "jira", "figma", "canva", "linkedin",
  "zoom", "meet", "drive", "docs.google", "sheets", "calendar", "gmail", "outlook",
  "zoho", "hubspot", "stripe", "paypal", "shopify", "office", "workspace", "crm",
  "عمل", "شغل", "مشروع", "شركة", "اجتماع", "عميل", "بريد", "إدارة", "مهام", "فريق"
];

export interface LocalWorkspaceContext {
  folders?: Folder[];
  tags?: Tag[];
  prompts?: AIPrompt[];
  tokens?: ApiToken[];
}

export function normalizeArabicAndText(input: string): string {
  return String(input || "")
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .trim();
}

function extractDomain(rawUrl: string): string {
  try {
    const withProto = normalizeHttpUrl(rawUrl);
    return new URL(withProto).hostname.replace(/^www\./, "");
  } catch {
    return "example.com";
  }
}

export function inferCategoryFromText(text: string): CategoryType {
  const norm = normalizeArabicAndText(text);
  if (TECH_KEYWORDS.some((kw) => norm.includes(normalizeArabicAndText(kw)))) return CategoryType.TECH;
  if (STUDY_KEYWORDS.some((kw) => norm.includes(normalizeArabicAndText(kw)))) return CategoryType.STUDY;
  if (ENTERTAINMENT_KEYWORDS.some((kw) => norm.includes(normalizeArabicAndText(kw)))) return CategoryType.ENTERTAINMENT;
  if (WORK_KEYWORDS.some((kw) => norm.includes(normalizeArabicAndText(kw)))) return CategoryType.WORK;
  return CategoryType.OTHER;
}

export function analyzeUrlLocally(
  url: string,
  language: string = "ar"
): { title: string; description: string; category: CategoryType; tags: string[]; faviconUrl: string } {
  const normalizedUrl = normalizeHttpUrl(url);
  const host = extractDomain(normalizedUrl);
  let pathname = "";
  try {
    pathname = new URL(normalizedUrl).pathname.replace(/^\/+|\/+$/g, "");
  } catch {
    pathname = "";
  }

  const title = deriveReadableTitleFromUrl(normalizedUrl) || host;
  const pathHint = pathname
    ? pathname
        .split(/[\/_-]+/)
        .filter(Boolean)
        .slice(0, 2)
        .join(" ")
    : "";

  const category = inferCategoryFromText(`${host} ${pathname}`);
  const isAr = language === "ar";

  const catArabicLabel: Record<CategoryType, string> = {
    [CategoryType.TECH]: "تقني وبرمجي",
    [CategoryType.WORK]: "عمل وإنتاجية",
    [CategoryType.STUDY]: "تعليمي ودراسة",
    [CategoryType.ENTERTAINMENT]: "ترفيهي ومحتوى",
    [CategoryType.OTHER]: "عام"
  };

  const description = isAr
    ? `رابط محفوظ من نطاق ${host} (${catArabicLabel[category]}).`
    : `Saved resource from ${host} (${category.toLowerCase()}).`;

  const tagSet = new Set<string>([
    host.split(".")[0].toLowerCase(),
    category.toLowerCase()
  ]);
  if (pathHint) {
    pathHint
      .split(/\s+/)
      .filter((w) => w.length >= 2)
      .slice(0, 2)
      .forEach((w) => tagSet.add(w.toLowerCase()));
  }

  return {
    title,
    description,
    category,
    tags: Array.from(tagSet).slice(0, 4),
    faviconUrl: buildFaviconForUrl(normalizedUrl) || `https://www.google.com/s2/favicons?domain=${host}&sz=128`
  };
}

export function naturalSearchLocally(
  query: string,
  bookmarks: Bookmark[],
  emails: EmailContact[]
): { bookmarkIds: string[]; emailIds: string[] } {
  const normQuery = normalizeArabicAndText(query);
  if (!normQuery) {
    return { bookmarkIds: [], emailIds: [] };
  }

  const stopWords = new Set(["ابحث", "بحث", "عن", "اريد", "هات", "اعرض", "find", "search", "for", "show", "me", "the"]);
  const tokens = normQuery
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  const wantsFavorites =
    normQuery.includes("مفضل") || normQuery.includes("نجم") || normQuery.includes("favorite") || normQuery.includes("star");
  const wantsBroken =
    normQuery.includes("مكسور") || normQuery.includes("بايظ") || normQuery.includes("معطل") || normQuery.includes("broken") || normQuery.includes("dead");
  const wantsDisposable =
    normQuery.includes("مؤقت") || normQuery.includes("وهمي") || normQuery.includes("disposable") || normQuery.includes("temp");

  const inferredCat = inferCategoryFromText(normQuery);
  const catKeywordsExplicit =
    normQuery.includes("تقن") || normQuery.includes("برمج") || normQuery.includes("tech") ||
    normQuery.includes("عمل") || normQuery.includes("شغل") || normQuery.includes("work") ||
    normQuery.includes("دراس") || normQuery.includes("تعلم") || normQuery.includes("study") ||
    normQuery.includes("ترفي") || normQuery.includes("entertain");

  const bookmarkIds = bookmarks
    .map((b) => {
      let score = 0;
      const haystack = normalizeArabicAndText(
        `${b.title} ${b.description} ${b.url} ${b.category} ${(b.tags || []).join(" ")}`
      );
      if (wantsFavorites && b.favorite) score += 5;
      if (wantsBroken && b.isBroken) score += 5;
      if (catKeywordsExplicit && b.category === inferredCat) score += 3;
      for (const tok of tokens) {
        if (haystack.includes(tok)) score += 3;
      }
      return { id: b.id, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.id);

  const emailIds = emails
    .map((e) => {
      let score = 0;
      const haystack = normalizeArabicAndText(
        `${e.name || ""} ${e.email} ${e.company || ""} ${e.domain} ${e.category} ${e.notes || ""} ${(e.tags || []).join(" ")}`
      );
      if (wantsFavorites && e.favorite) score += 5;
      if (wantsDisposable && e.isDisposable) score += 5;
      if (catKeywordsExplicit && e.category === inferredCat) score += 3;
      for (const tok of tokens) {
        if (haystack.includes(tok)) score += 3;
      }
      return { id: e.id, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.id);

  return { bookmarkIds, emailIds };
}

export function fixBrokenUrlLocally(
  url: string,
  title: string,
  language: string = "ar"
): { diagnosis: string; suggestions: { url: string; label: string }[] } {
  const isAr = language === "ar";
  const raw = String(url || "").trim();
  const suggestions: { url: string; label: string }[] = [];

  let fixedProto = raw
    .replace(/^htps?:\/\//i, "https://")
    .replace(/^htt[p]?:\/\/?/i, "https://")
    .replace(/^http:\/\//i, "https://");

  if (!/^https?:\/\//i.test(fixedProto)) {
    fixedProto = `https://${fixedProto.replace(/^\/+/, "")}`;
  }

  fixedProto = fixedProto
    .replace(/\.con(\/|$)/i, ".com$1")
    .replace(/\.cm(\/|$)/i, ".com$1")
    .replace(/\.og(\/|$)/i, ".org$1");

  if (fixedProto !== raw) {
    suggestions.push({
      url: fixedProto,
      label: isAr ? "تصحيح البروتوكول/النطاق إلى HTTPS" : "Fix protocol / domain typo (HTTPS)"
    });
  }

  try {
    const parsed = new URL(fixedProto);
    const rootUrl = `${parsed.protocol}//${parsed.hostname}/`;
    if (rootUrl !== fixedProto && rootUrl !== raw) {
      suggestions.push({
        url: rootUrl,
        label: isAr ? "الصفحة الرئيسية للموقع (حذف المسار المكسور)" : "Site Homepage (strip broken sub-path)"
      });
    }
    const hostNoWww = parsed.hostname.startsWith("www.")
      ? parsed.hostname.slice(4)
      : `www.${parsed.hostname}`;
    const altWww = `${parsed.protocol}//${hostNoWww}${parsed.pathname === "/" ? "" : parsed.pathname}`;
    if (altWww !== fixedProto) {
      suggestions.push({
        url: altWww,
        label: isAr ? (parsed.hostname.startsWith("www.") ? "تجربة بدون www" : "تجربة مع www") : "Toggle www subdomain"
      });
    }
  } catch {
    if (title) {
      const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "");
      if (slug) {
        suggestions.push({
          url: `https://www.${slug}.com`,
          label: isAr ? `تخمين النطاق من الاسم (${slug}.com)` : `Domain guess (${slug}.com)`
        });
      }
    }
  }

  const deduped = suggestions.filter(
    (item, idx, arr) => arr.findIndex((x) => x.url === item.url) === idx
  );

  const diagnosis = isAr
    ? `تم فحص الرابط محلياً: غالباً ما يكون العطل بسبب تغيير المسار الفرعي أو استخدام HTTP قديم أو خطأ إملائي في اسم النطاق.`
    : `Local diagnosis: the link is likely failing due to a moved sub-path, outdated HTTP scheme, or domain typo.`;

  return {
    diagnosis,
    suggestions: deduped.slice(0, 3)
  };
}

export function translateTextLocally(text: string): string {
  const trimmed = String(text || "").trim();
  if (!trimmed) return "";
  const isMostlyArabic = /[\u0600-\u06FF]/.test(trimmed);
  if (!isMostlyArabic) return trimmed;

  const dictionary: [RegExp, string][] = [
    [/تلخيص|لخص/g, "Summarize"],
    [/ترجم|ترجمة/g, "Translate"],
    [/اكتب|أنشئ/g, "Write"],
    [/برمجة|كود/g, "code"],
    [/موقع|روابط/g, "website links"],
    [/بريد إلكتروني|إيميل/g, "email"],
    [/تحليل|حلل/g, "Analyze"],
    [/احترافي|احترافية/g, "professional"],
    [/بالعربية/g, "in Arabic"],
    [/بالإنجليزية/g, "in English"]
  ];

  let out = trimmed;
  for (const [pattern, replacement] of dictionary) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

export function runLocalChat(
  messages: { role: string; content: string }[],
  bookmarks: Bookmark[],
  emails: EmailContact[],
  language: string = "ar",
  context: LocalWorkspaceContext = {}
): { text: string; action: string; payload: any; modelUsed: string } {
  const isAr = language === "ar";
  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const raw = lastUserMsg.trim();
  const norm = normalizeArabicAndText(raw);

  const folders = context.folders || [];
  const tags = context.tags || [];
  const prompts = context.prompts || [];
  const tokens = context.tokens || [];

  const mentionsDelete =
    norm.includes("امسح") || norm.includes("مسح") || norm.includes("احذف") || norm.includes("حذف") ||
    norm.includes("نظف") || norm.includes("ازل") || norm.includes("delete") || norm.includes("remove");
  const hasSaveIntent =
    norm.includes("احفظ") || norm.includes("حفظ") || norm.includes("اضف") || norm.includes("ضيف") ||
    norm.includes("سجل") || norm.includes("انشئ") || norm.includes("اعمل") || norm.includes("save") ||
    norm.includes("add") || norm.includes("create") || norm.includes("register") || norm.includes("bookmark");
  const mentionsPermanent = norm.includes("نهائ") || norm.includes("forever") || norm.includes("permanent");

  // 1. Delete broken links
  const mentionsBroken =
    norm.includes("مكسور") || norm.includes("بايظ") || norm.includes("معطل") || norm.includes("تالف") ||
    norm.includes("broken") || norm.includes("dead");

  if (mentionsBroken && mentionsDelete) {
    return {
      text: isAr
        ? `🤖 [المحرك الداخلي] جاري فحص الروابط المكسورة وحذفها${mentionsPermanent ? " نهائياً" : " ونقلها إلى المهملات"}...`
        : `🤖 [Built-in Engine] Scanning for broken links and ${mentionsPermanent ? "permanently deleting" : "moving to trash"}...`,
      action: "delete-broken-links",
      payload: { permanent: mentionsPermanent },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 2. Delete specific email or bookmark
  const emailMatch = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const urlMatch =
    raw.match(/https?:\/\/[^\s"'<>]+/i) ||
    raw.match(/\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|dev|ai|app|co|me|edu|gov|sa|eg|info)(?:\/[^\s"'<>]*)?/i);

  if (mentionsDelete && emailMatch) {
    const emailAddr = emailMatch[0].toLowerCase();
    return {
      text: isAr
        ? `🤖 [المحرك الداخلي] جاري البحث عن البريد **${emailAddr}** لحذفه...`
        : `🤖 [Built-in Engine] Deleting email contact **${emailAddr}**...`,
      action: "delete-email",
      payload: { email: emailAddr },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  if (mentionsDelete && (urlMatch || norm.includes("موقع") || norm.includes("رابط") || norm.includes("bookmark"))) {
    const cleanQuery = raw
      .replace(/^(امسح|احذف|حذف|مسح|delete|remove)\s+(الموقع|الرابط|موقع|رابط|bookmark|link)?\s*/i, "")
      .trim();
    return {
      text: isAr
        ? `🤖 [المحرك الداخلي] جاري حذف الرابط المطابق لـ **${urlMatch ? urlMatch[0] : cleanQuery}**...`
        : `🤖 [Built-in Engine] Removing bookmark matching **${urlMatch ? urlMatch[0] : cleanQuery}**...`,
      action: "delete-bookmark",
      payload: {
        url: urlMatch ? normalizeHttpUrl(urlMatch[0]) : undefined,
        title: cleanQuery || undefined,
        permanent: mentionsPermanent
      },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 3. Create Folder intent
  const mentionsFolder = norm.includes("مجلد") || norm.includes("فولدر") || norm.includes("folder");
  if (mentionsFolder && (hasSaveIntent || norm.includes("جديد"))) {
    const folderType: "bookmark" | "email" | "all" =
      norm.includes("ايميل") || norm.includes("بريد") || norm.includes("email")
        ? "email"
        : norm.includes("موقع") || norm.includes("روابط") || norm.includes("رابط") || norm.includes("bookmark")
        ? "bookmark"
        : "all";
    const strippedName = raw
      .replace(/.*?(مجلد|فولدر|folder)\s*(جديد|باسم|للروابط|للمواقع|للايميلات|للبريد)?\s*/i, "")
      .replace(/["'«»]/g, "")
      .trim();
    const folderName = strippedName || (isAr ? "مجلد جديد" : "New Folder");
    return {
      text: isAr
        ? `🤖 [المحرك الداخلي] جاري إنشاء مجلد **${folderName}** (النوع: ${folderType === "bookmark" ? "مواقع" : folderType === "email" ? "إيميلات" : "الكل"})...`
        : `🤖 [Built-in Engine] Creating folder **${folderName}** (${folderType})...`,
      action: "create-folder",
      payload: { name: folderName, type: folderType },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 4. Create Tag intent
  const mentionsTag = norm.includes("وسم") || norm.includes("تاج") || norm.includes("tag");
  if (mentionsTag && hasSaveIntent) {
    const strippedTag = raw
      .replace(/.*?(وسم|تاج|tag)\s*(جديد|باسم)?\s*/i, "")
      .replace(/["'#]/g, "")
      .trim()
      .split(/\s+/)[0];
    if (strippedTag) {
      return {
        text: isAr
          ? `🤖 [المحرك الداخلي] جاري إنشاء الوسم **#${strippedTag}**...`
          : `🤖 [Built-in Engine] Creating tag **#${strippedTag}**...`,
        action: "create-tag",
        payload: { name: strippedTag.toLowerCase(), color: "#6366f1" },
        modelUsed: LOCAL_BUILTIN_MODEL_ID
      };
    }
  }

  // 5. Save API Token intent (e.g. gsk_..., sk-..., ghp_..., hf_..., sbp_...)
  const apiKeyMatch = raw.match(/\b(gsk_[A-Za-z0-9_-]{12,}|sk-[A-Za-z0-9_-]{12,}|ghp_[A-Za-z0-9_-]{12,}|hf_[A-Za-z0-9_-]{12,}|sb_[A-Za-z0-9_-]{12,})\b/);
  if (apiKeyMatch || ((norm.includes("توكين") || norm.includes("مفتاح") || norm.includes("token") || norm.includes("api key")) && hasSaveIntent)) {
    const tokenVal = apiKeyMatch?.[0] || "";
    const provider = tokenVal.startsWith("gsk_")
      ? "groq"
      : tokenVal.startsWith("sk-")
      ? "openai"
      : tokenVal.startsWith("ghp_")
      ? "github"
      : tokenVal.startsWith("hf_")
      ? "huggingface"
      : norm.includes("supabase") || norm.includes("سبيس")
      ? "supabase"
      : "custom";
    if (tokenVal) {
      return {
        text: isAr
          ? `🤖 [المحرك الداخلي] جاري حفظ المفتاح (${provider.toUpperCase()}) داخل سجل التوكينات...`
          : `🤖 [Built-in Engine] Saving ${provider.toUpperCase()} API key to Tokens Vault...`,
        action: "save-token",
        payload: {
          name: `${provider.toUpperCase()} AI Key`,
          provider,
          tokenValue: tokenVal,
          isActive: provider === "groq"
        },
        modelUsed: LOCAL_BUILTIN_MODEL_ID
      };
    }
  }

  // 6. Save Email intent
  if (emailMatch && (hasSaveIntent || raw === emailMatch[0])) {
    const email = emailMatch[0].toLowerCase();
    const [localPart, domain] = email.split("@");
    const inferredName = localPart
      .split(/[._-]+/)
      .filter(Boolean)
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(" ");
    const company = (domain.split(".")[0] || "").toUpperCase();
    const category = inferCategoryFromText(`${email} ${raw}`);

    return {
      text: isAr
        ? `🤖 [المحرك الداخلي] جاري تسجيل البريد الإلكتروني **${email}** وتصنيفه تلقائياً...`
        : `🤖 [Built-in Engine] Saving email contact **${email}** now...`,
      action: "save-email",
      payload: {
        email,
        name: inferredName || email,
        domain,
        company,
        category,
        tags: [company.toLowerCase(), "smart-ai"].filter(Boolean)
      },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 7. Save URL intent (handles bare URL or explicit save request)
  if (urlMatch && (hasSaveIntent || raw === urlMatch[0] || norm.startsWith("سجل ") || norm.startsWith("احفظ "))) {
    const normalizedUrl = normalizeHttpUrl(urlMatch[0]);
    const meta = analyzeUrlLocally(normalizedUrl, language);
    return {
      text: isAr
        ? `🤖 [المحرك الداخلي] تم تحليل الموقع **${meta.title}** (${meta.category})، جاري تسجيله وحفظه الآن...`
        : `🤖 [Built-in Engine] Analyzed **${meta.title}** (${meta.category}). Registering website now...`,
      action: "save-bookmark",
      payload: {
        url: normalizedUrl,
        title: meta.title,
        description: meta.description,
        category: meta.category,
        tags: meta.tags
      },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 8. Scan / audit links intent
  const mentionsAudit =
    norm.includes("افحص") || norm.includes("فحص") || norm.includes("تاكد") || norm.includes("شيك") ||
    norm.includes("scan") || norm.includes("audit") || norm.includes("check");
  const mentionsLinks =
    norm.includes("رابط") || norm.includes("روابط") || norm.includes("موقع") || norm.includes("مواقع") ||
    norm.includes("link") || norm.includes("url") || mentionsBroken;

  if (mentionsAudit && mentionsLinks) {
    return {
      text: isAr
        ? "🤖 [المحرك الداخلي] جاري فحص جميع الروابط المحفوظة للتأكد من استجابتها..."
        : "🤖 [Built-in Engine] Auditing all saved bookmarks for reachability...",
      action: "audit-links",
      payload: null,
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 9. Merge duplicates intent
  const mentionsMerge =
    norm.includes("دمج") || norm.includes("ادمج") || norm.includes("مكرر") || norm.includes("تكرار") ||
    norm.includes("merge") || norm.includes("duplicate") || norm.includes("dedupe");
  if (mentionsMerge) {
    return {
      text: isAr
        ? "🤖 [المحرك الداخلي] جاري البحث عن الروابط والإيميلات المكررة ودمجها..."
        : "🤖 [Built-in Engine] Finding and merging duplicate bookmarks and contacts...",
      action: "merge-duplicates",
      payload: null,
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 10. Navigate / Open specific workspace tabs
  if (norm.includes("سبيس") || norm.includes("supabase")) {
    return {
      text: isAr
        ? "🗄️ [المحرك الداخلي] جاري فتح مستكشف قاعدة بيانات Supabase المباشر..."
        : "🗄️ [Built-in Engine] Opening Supabase Live Explorer...",
      action: "navigate",
      payload: { section: "supabase_explorer" },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }
  if (norm.includes("كود") && (norm.includes("برنامج") || norm.includes("تحميل") || norm.includes("داونلود") || norm.includes("برومبت"))) {
    return {
      text: isAr
        ? "💻 [المحرك الداخلي] جاري فتح استوديو كود البرنامج والبرومبتات والتحميل..."
        : "💻 [Built-in Engine] Opening Code & Prompts Studio...",
      action: "navigate",
      payload: { section: "code_studio" },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 11. Stats / summary / count queries
  const wantsStats =
    norm.includes("كم") || norm.includes("احصائ") || norm.includes("ملخص") || norm.includes("تقرير") ||
    norm.includes("عدد") || norm.includes("حاله") || norm.includes("بيانات") ||
    norm.includes("stat") || norm.includes("summary") || norm.includes("count") || norm.includes("how many") || norm.includes("report");

  const brokenCount = bookmarks.filter((b) => b.isBroken).length;
  const favBookmarksCount = bookmarks.filter((b) => b.favorite).length;
  const disposableCount = emails.filter((e) => e.isDisposable).length;
  const verifiedEmailsCount = emails.filter((e) => e.verified).length;

  if (wantsStats) {
    const text = isAr
      ? `📊 **تقرير مساحتك الشامل:**\n` +
        `• المواقع المحفوظة: **${bookmarks.length}** (المفضلة: **${favBookmarksCount}** | المكسورة: **${brokenCount}**)\n` +
        `• الإيميلات: **${emails.length}** (الموثقة: **${verifiedEmailsCount}** | المؤقتة: **${disposableCount}**)\n` +
        `• المجلدات: **${folders.length}** | الوسوم: **${tags.length}** | البرومبتات: **${prompts.length}** | التوكينات: **${tokens.length}**`
      : `📊 **Workspace Summary:**\n` +
        `• Bookmarks: **${bookmarks.length}** (Favorites: **${favBookmarksCount}** | Broken: **${brokenCount}**)\n` +
        `• Emails: **${emails.length}** (Verified: **${verifiedEmailsCount}** | Disposable: **${disposableCount}**)\n` +
        `• Folders: **${folders.length}** | Tags: **${tags.length}** | Prompts: **${prompts.length}** | Tokens: **${tokens.length}**`;

    return {
      text,
      action: "none",
      payload: null,
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 12. Comprehensive Search across Bookmarks, Emails, Folders, Prompts, Tokens
  const searchResult = naturalSearchLocally(raw, bookmarks, emails);
  const matchingFolders = folders.filter((f) => normalizeArabicAndText(f.name).includes(norm));
  const matchingPrompts = prompts.filter((p) =>
    normalizeArabicAndText(`${p.titleAr} ${p.titleEn} ${p.promptText}`).includes(norm)
  );
  const matchingTokens = tokens.filter((tk) =>
    normalizeArabicAndText(`${tk.name} ${tk.provider} ${tk.model || ""}`).includes(norm)
  );

  if (
    searchResult.bookmarkIds.length > 0 ||
    searchResult.emailIds.length > 0 ||
    matchingFolders.length > 0 ||
    matchingPrompts.length > 0 ||
    matchingTokens.length > 0
  ) {
    const matchedBookmarks = bookmarks.filter((b) => searchResult.bookmarkIds.includes(b.id)).slice(0, 6);
    const matchedEmails = emails.filter((e) => searchResult.emailIds.includes(e.id)).slice(0, 5);

    const lines: string[] = [];
    lines.push(
      isAr
        ? `🔍 **نتائج البحث الشامل (${matchedBookmarks.length} موقع، ${matchedEmails.length} إيميل، ${matchingFolders.length} مجلد، ${matchingPrompts.length} برومبت):**`
        : `🔍 **Workspace Search Results (${matchedBookmarks.length} sites, ${matchedEmails.length} emails, ${matchingFolders.length} folders, ${matchingPrompts.length} prompts):**`
    );
    for (const b of matchedBookmarks) {
      lines.push(`• 🔗 **${b.title}** — ${b.url} [${b.category}]`);
    }
    for (const e of matchedEmails) {
      lines.push(`• 📧 **${e.name || e.email}** — ${e.email}${e.company ? ` (${e.company})` : ""}`);
    }
    for (const f of matchingFolders) {
      lines.push(`• 📁 **${f.name}** (${f.type})`);
    }
    for (const p of matchingPrompts.slice(0, 3)) {
      lines.push(`• ✨ **${isAr ? p.titleAr : p.titleEn}**`);
    }
    for (const tk of matchingTokens.slice(0, 3)) {
      lines.push(`• 🔑 **${tk.name}** (${tk.provider})`);
    }

    return {
      text: lines.join("\n"),
      action: "search-workspace",
      payload: {
        query: raw,
        bookmarkIds: searchResult.bookmarkIds,
        emailIds: searchResult.emailIds
      },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 13. Helpful fallback guide
  const helpText = isAr
    ? `🤖 **المساعد الذكي الشامل جاهز! يمكنك أن تطلب مني أي شيء مثل:**\n` +
      `• "سجل موقع youtube.com" أو لصق أي رابط لحفظه فوراً\n` +
      `• "أضف إيميل name@company.com" لحفظ جهة اتصال\n` +
      `• "أنشئ مجلد مواقع جديد باسم أدوات التصميم"\n` +
      `• "احذف رابط example.com" أو "امسح الروابط المكسورة"\n` +
      `• "ابحث عن github" أو "افتح قاعدة بيانات سبيس" أو "افتح كود البرنامج"`
    : `🤖 **Full Workspace AI Ready! Try commands like:**\n` +
      `• "Save website youtube.com" or paste any URL\n` +
      `• "Add email name@company.com"\n` +
      `• "Create folder for bookmarks called Design Tools"\n` +
      `• "Delete broken links" or "Search for github"\n` +
      `• "Open Supabase explorer" or "Open source code studio"`;

  return {
    text: helpText,
    action: "none",
    payload: null,
    modelUsed: LOCAL_BUILTIN_MODEL_ID
  };
}
