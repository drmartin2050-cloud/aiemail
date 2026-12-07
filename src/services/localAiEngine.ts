/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Bookmark, CategoryType, EmailContact } from "../types";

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
  "music", "video", "game", "movie", "stream",
  "ترفيه", "فيديو", "أغاني", "موسيقى", "فيلم", "مسلسل", "ألعاب", "يوتيوب"
];

const WORK_KEYWORDS = [
  "notion", "slack", "trello", "asana", "jira", "figma", "canva", "linkedin",
  "zoom", "meet", "drive", "docs.google", "sheets", "calendar", "gmail", "outlook",
  "zoho", "hubspot", "stripe", "paypal", "shopify", "office", "workspace", "crm",
  "عمل", "شغل", "مشروع", "شركة", "اجتماع", "عميل", "بريد", "إدارة", "مهام", "فريق"
];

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
    const withProto = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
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

function buildReadableHostTitle(host: string): string {
  const base = host.split(".")[0] || host;
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export function analyzeUrlLocally(
  url: string,
  language: string = "ar"
): { title: string; description: string; category: CategoryType; tags: string[]; faviconUrl: string } {
  const normalizedUrl = /^https?:\/\//i.test(url.trim()) ? url.trim() : `https://${url.trim()}`;
  const host = extractDomain(normalizedUrl);
  let pathname = "";
  try {
    pathname = new URL(normalizedUrl).pathname.replace(/^\/+|\/+$/g, "");
  } catch {
    pathname = "";
  }

  const brand = buildReadableHostTitle(host);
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

  const title = pathHint ? `${brand} — ${pathHint}` : `${brand}`;
  const description = isAr
    ? `رابط محفوظ من نطاق ${host} (${catArabicLabel[category]}) تم تحليله محلياً بدون إنترنت خارجي.`
    : `Saved resource from ${host} (${category.toLowerCase()}) analyzed locally by the built-in engine.`;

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
    faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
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

  const tokens = normQuery.split(/\s+/).filter((t) => t.length >= 2);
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
  language: string = "ar"
): { text: string; action: string; payload: any; modelUsed: string } {
  const isAr = language === "ar";
  const lastUserMsg = [...messages].reverse().find((m) => m.role === "user")?.content || "";
  const raw = lastUserMsg.trim();
  const norm = normalizeArabicAndText(raw);

  // 1. Check for URL + save intent OR bare URL with explicit add intent
  const urlMatch = raw.match(/https?:\/\/[^\s"'<>]+/i) || raw.match(/\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|dev|ai|app|co|me|edu|gov|sa|eg|info)(?:\/[^\s"'<>]*)?/i);
  const hasSaveIntent =
    norm.includes("احفظ") || norm.includes("حفظ") || norm.includes("اضف") || norm.includes("ضيف") ||
    norm.includes("سجل") || norm.includes("save") || norm.includes("add") || norm.includes("bookmark");

  // 2. Check for Email + save intent
  const emailMatch = raw.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch && hasSaveIntent) {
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
        ? `🤖 [المحرك الداخلي] جاري حفظ البريد الإلكتروني **${email}** وتصنيفه تلقائياً...`
        : `🤖 [Built-in Engine] Saving email contact **${email}** now...`,
      action: "save-email",
      payload: {
        email,
        name: inferredName || email,
        domain,
        company,
        category,
        tags: [company.toLowerCase(), "local-ai"].filter(Boolean)
      },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  if (urlMatch && (hasSaveIntent || raw === urlMatch[0])) {
    const rawUrl = urlMatch[0];
    const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const meta = analyzeUrlLocally(normalizedUrl, language);
    return {
      text: isAr
        ? `🤖 [المحرك الداخلي] تم تحليل الرابط **${meta.title}** وتصنيفه (${meta.category})، جاري حفظه الآن...`
        : `🤖 [Built-in Engine] Analyzed **${meta.title}** (${meta.category}). Saving bookmark now...`,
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

  // 3. Delete broken links intent
  const mentionsBroken =
    norm.includes("مكسور") || norm.includes("بايظ") || norm.includes("معطل") || norm.includes("تالف") ||
    norm.includes("broken") || norm.includes("dead");
  const mentionsDelete =
    norm.includes("امسح") || norm.includes("مسح") || norm.includes("احذف") || norm.includes("حذف") ||
    norm.includes("نظف") || norm.includes("ازل") || norm.includes("delete") || norm.includes("remove") || norm.includes("clean");
  const mentionsPermanent = norm.includes("نهائ") || norm.includes("forever") || norm.includes("permanent");

  if (mentionsBroken && mentionsDelete) {
    return {
      text: isAr
        ? `🤖 [المحرك الداخلي] جاري فحص الروابط المكسورة وحذفها${mentionsPermanent ? " نهائياً" : " ونقلها إلى سلة المهملات"}...`
        : `🤖 [Built-in Engine] Scanning for broken links and ${mentionsPermanent ? "permanently deleting" : "moving to trash"}...`,
      action: "delete-broken-links",
      payload: { permanent: mentionsPermanent },
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 4. Scan / audit links intent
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

  // 5. Merge duplicates intent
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

  // 6. Stats / summary / count queries
  const wantsStats =
    norm.includes("كم") || norm.includes("احصائ") || norm.includes("ملخص") || norm.includes("تقرير") ||
    norm.includes("عدد") || norm.includes("حاله") || norm.includes("بيانات") ||
    norm.includes("stat") || norm.includes("summary") || norm.includes("count") || norm.includes("how many") || norm.includes("report");

  const brokenCount = bookmarks.filter((b) => b.isBroken).length;
  const favBookmarksCount = bookmarks.filter((b) => b.favorite).length;
  const disposableCount = emails.filter((e) => e.isDisposable).length;
  const verifiedEmailsCount = emails.filter((e) => e.verified).length;

  const uniqueUrls = new Set(bookmarks.map((b) => b.url.trim().toLowerCase()));
  const dupBookmarks = Math.max(0, bookmarks.length - uniqueUrls.size);
  const uniqueEmails = new Set(emails.map((e) => e.email.trim().toLowerCase()));
  const dupEmails = Math.max(0, emails.length - uniqueEmails.size);

  if (wantsStats) {
    const text = isAr
      ? `📊 **تقرير مساحتك (عبر المحرك الذكي الداخلي):**\n` +
        `• إجمالي الروابط المحفوظة: **${bookmarks.length}** (المفضلة: **${favBookmarksCount}** | المكسورة: **${brokenCount}**)\n` +
        `• إجمالي الإيميلات وجهات الاتصال: **${emails.length}** (الموثقة: **${verifiedEmailsCount}** | المؤقتة: **${disposableCount}**)\n` +
        `• التكرارات القابلة للدمج: **${dupBookmarks}** روابط + **${dupEmails}** إيميلات\n\n` +
        `💡 يمكنك كتابة: "افحص الروابط" أو "ادمج المكرر" أو لصق أي رابط لحفظه فوراً.`
      : `📊 **Workspace Report (Built-in Local Engine):**\n` +
        `• Bookmarks: **${bookmarks.length}** (Favorites: **${favBookmarksCount}** | Broken: **${brokenCount}**)\n` +
        `• Emails: **${emails.length}** (Verified: **${verifiedEmailsCount}** | Disposable: **${disposableCount}**)\n` +
        `• Mergeable Duplicates: **${dupBookmarks}** links + **${dupEmails}** emails\n\n` +
        `💡 Try saying "scan links", "merge duplicates", or paste a URL to save it.`;

    return {
      text,
      action: "none",
      payload: null,
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 7. Semantic search over workspace items
  const searchResult = naturalSearchLocally(raw, bookmarks, emails);
  if (searchResult.bookmarkIds.length > 0 || searchResult.emailIds.length > 0) {
    const matchedBookmarks = bookmarks.filter((b) => searchResult.bookmarkIds.includes(b.id)).slice(0, 5);
    const matchedEmails = emails.filter((e) => searchResult.emailIds.includes(e.id)).slice(0, 5);

    const lines: string[] = [];
    lines.push(
      isAr
        ? `🔍 **نتائج البحث الذكي من مساحتك (${searchResult.bookmarkIds.length} رابط، ${searchResult.emailIds.length} إيميل):**`
        : `🔍 **Local Smart Matches (${searchResult.bookmarkIds.length} links, ${searchResult.emailIds.length} emails):**`
    );
    for (const b of matchedBookmarks) {
      lines.push(`• 🔗 **${b.title}** — ${b.url} [${b.category}]`);
    }
    for (const e of matchedEmails) {
      lines.push(`• 📧 **${e.name || e.email}** — ${e.email}${e.company ? ` (${e.company})` : ""}`);
    }

    return {
      text: lines.join("\n"),
      action: "none",
      payload: null,
      modelUsed: LOCAL_BUILTIN_MODEL_ID
    };
  }

  // 8. Helpful fallback guide
  const helpText = isAr
    ? `🤖 **أهلاً بك! أنا المحرك الذكي الداخلي (أعمل بالكامل داخل البرنامج بدون الحاجة لمفتاح خارجي أو إنترنت):**\n` +
      `لديك حالياً **${bookmarks.length}** رابط و **${emails.length}** بريد إلكتروني.\n\n` +
      `جرب أحد هذه الأوامر المباشرة:\n` +
      `• "احفظ رابط https://n8n.io" — لإضافة وتحليل أي موقع فوراً\n` +
      `• "أضف إيميل name@company.com" — لحفظ جهة اتصال\n` +
      `• "افحص الروابط" أو "امسح الروابط المكسورة"\n` +
      `• "ادمج التكرارات" أو "اعرض ملخص إحصائياتي"\n` +
      `• اكتب أي كلمة بحث (مثل: تقنية، عمل، github) للبحث داخل بياناتك.`
    : `🤖 **Built-in Local AI Assistant Ready (Zero external key required):**\n` +
      `You currently have **${bookmarks.length}** bookmarks and **${emails.length}** emails.\n\n` +
      `Try direct commands:\n` +
      `• "Save link https://n8n.io"\n` +
      `• "Add email name@company.com"\n` +
      `• "Scan links" or "Delete broken links"\n` +
      `• "Merge duplicates" or "Show stats"\n` +
      `• Type any topic/domain keyword to search your saved data.`;

  return {
    text: helpText,
    action: "none",
    payload: null,
    modelUsed: LOCAL_BUILTIN_MODEL_ID
  };
}
