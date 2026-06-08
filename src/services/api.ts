/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Bookmark, EmailContact, CategoryType } from "../types";

export function getDomain(url: string): string {
  try {
    const u = new URL(url);
    return u.hostname.replace("www.", "");
  } catch {
    return "example.com";
  }
}

export class AIService {
  // 1. URL Analysis (Smart Add)
  static async analyzeUrl(url: string, language: string = "ar"): Promise<{ title: string; description: string; category: CategoryType; tags: string[]; faviconUrl: string }> {
    try {
      const response = await fetch("/api/gemini/analyze-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, language })
      });
      if (response.ok) {
        return await response.json();
      }
      throw new Error("Proxy error response");
    } catch (err) {
      console.warn("API Service fallback triggered for url scraping:", err);
      // Fast client side predictions
      const host = getDomain(url);
      const hostSplits = host.split(".")[0];
      const capitalized = hostSplits.charAt(0).toUpperCase() + hostSplits.slice(1);
      const isAr = language === "ar";
      
      return {
        title: `${capitalized} - Portal`,
        description: isAr 
          ? `موقع الموارد والبيانات المرجعية لعنوان النطاق الإلكتروني ${host}.`
          : `Official reference indexes and web content directories registered on domain ${host}.`,
        category: host.includes("learn") || host.includes("edu") ? CategoryType.STUDY : CategoryType.OTHER,
        tags: [hostSplits, "imported"],
        faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
      };
    }
  }

  // 2. Email Address contact verification checker
  static async verifyEmail(email: string): Promise<{ valid: boolean; isDisposable: boolean; domain: string; company: string }> {
    try {
      const response = await fetch("/api/gemini/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      if (response.ok) {
        return await response.json();
      }
      throw new Error("Proxy verification failed");
    } catch (err) {
      console.warn("API Service fallback triggered for email audit:", err);
      const splits = email.split("@");
      const domainVal = splits[1]?.toLowerCase() || "example.com";
      const isDisposable = domainVal === "yopmail.com" || domainVal === "mailinator.com" || domainVal.includes("temp");
      const companyVal = domainVal.split(".")[0].toUpperCase();

      return {
        valid: !isDisposable && email.includes("@") && email.includes("."),
        isDisposable,
        domain: domainVal,
        company: companyVal
      };
    }
  }

  // 3. Natural Language semantic search lookup matching
  static async naturalSearch(query: string, bookmarks: Bookmark[], emails: EmailContact[], language: string = "ar"): Promise<{ bookmarkIds: string[]; emailIds: string[] }> {
    try {
      const response = await fetch("/api/gemini/natural-search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, bookmarks, emails, language })
      });
      if (response.ok) {
        return await response.json();
      }
      throw new Error("Proxy search failed");
    } catch (err) {
      console.warn("API Service fallback triggered for search:", err);
      // Client-side quick lexical fallback
      const terms = query.toLowerCase().split(/\s+/);
      
      const bIds = bookmarks
        .filter(b => {
          const content = `${b.title} ${b.description} ${b.url} ${b.category} ${b.tags.join(" ")}`.toLowerCase();
          return terms.every(term => content.includes(term));
        })
        .map(b => b.id);

      const eIds = emails
        .filter(e => {
          const content = `${e.email} ${e.name || ""} ${e.company || ""} ${e.tags.join(" ")}`.toLowerCase();
          return terms.every(term => content.includes(term));
        })
        .map(e => e.id);

      return { bookmarkIds: bIds, emailIds: eIds };
    }
  }

  // 4. Conversational Chat message channel
  static async sendChatMessage(messages: { role: string; content: string }[], bookmarks: Bookmark[], emails: EmailContact[], language: string = "ar", model: string = "gemini"): Promise<{ text: string; action?: string; payload?: any }> {
    try {
      const response = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, bookmarks, emails, language, model })
      });
      if (response.ok) {
        return await response.json();
      }
      throw new Error("Proxy chatbot failed");
    } catch (err) {
      console.warn("API Service fallback triggered for chat conversations:", err);
      const isAr = language === "ar";
      const userText = messages[messages.length - 1]?.content.toLowerCase() || "";
      let text = "";

      if (isAr) {
        text = `أهلاً بك! أنا نظام التحليل والتشغيل الاحتياطي بالمتصفح.
        أنا متصل بقاعدة بيانات جيبك المحلية:
        - المواقع المحفوظة: **${bookmarks.length}**.
        - قائمة جهات الاتصال: **${emails.length}**.
        بسبب عدم توفر الاتصال بمشغل Gemini السحابي، جرب تشغيل فحص سلامة الروابط أو دمج المكررات من لوحة التحكم!`;
        
        if (userText.includes("مكرر") || userText.includes("دمج") || userText.includes("تنظيف")) {
          return { text: text + "\n\n💡 لقد لاحظت رغبتك بالدمج والترشيح! سأقود تشغيل أداة دمج المهام والمواقع فوراً.", action: "merge-duplicates" };
        }
      } else {
        text = `Hello! I'm running under client-side backup offline heuristics.
        Currently indexing:
        - Saved URLs: **${bookmarks.length}**.
        - Active Email Directories: **${emails.length}**.
        Since Gemini cloud is currently unconfigured, feel free to run active maintenance directly from the dashboard panel!`;

        if (userText.includes("merge") || userText.includes("duplicate") || userText.includes("clean")) {
          return { text: text + "\n\n💡 I see you want to clean up duplicates! Action sequence 'merge-duplicates' has been queued.", action: "merge-duplicates" };
        }
      }

      return { text };
    }
  }

  // 5. Intelligent Broken URL fixer
  static async fixBrokenUrl(url: string, title: string, language: string = "ar"): Promise<{ diagnosis: string; suggestions: { url: string; label: string }[] }> {
    try {
      const response = await fetch("/api/gemini/fix-broken-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, title, language })
      });
      if (response.ok) {
        return await response.json();
      }
      throw new Error("Proxy fix failed");
    } catch (err) {
      console.warn("API Service fallback triggered for fixBrokenUrl:", err);
      // Fallback heuristics
      const isAr = language === "ar";
      let suggestedUrl = url;
      let diagnosis = isAr 
        ? "نوع المشكلة: يبدو أن رابط الموقع به خطأ كتابي أو مشكلة في البروتوكول (HTTP/HTTPS) أو تعطل مؤقت بالخادم." 
        : "Type of issue: The link seems to have an address typo, a protocol mismatch (HTTP/HTTPS), or a temporary server outage.";

      const typoMatches: { pattern: string; replace: string; labelEn: string; labelAr: string }[] = [
        { pattern: "gogle", replace: "google.com", labelEn: "Correct Google Domain", labelAr: "تصحيح نطاق جوجل" },
        { pattern: "github.cm", replace: "github.com", labelEn: "Correct GitHub .com Domain", labelAr: "تصحيح نطاق Github دوت كوم" },
        { pattern: "gitub", replace: "github.com", labelEn: "Correct GitHub Spelling", labelAr: "تصحيح إملاء Github" },
        { pattern: "facebok", replace: "facebook.com", labelEn: "Correct Facebook Spelling", labelAr: "تصحيح إملاء فيسبوك" },
        { pattern: "youtube.cm", replace: "youtube.com", labelEn: "Correct YouTube Domain", labelAr: "تصحيح نطاق يوتيوب" },
      ];

      const suggestions = [];

      // Try HTTPS switch if currently HTTP
      if (url.startsWith("http://")) {
        const httpsUrl = url.replace("http://", "https://");
        suggestions.push({
          url: httpsUrl,
          label: isAr ? "تجربة بروتوكول اتصال آمن (HTTPS)" : "Try Secure Connection Protocol (HTTPS)"
        });
      }

      // Check standard typos
      for (const tM of typoMatches) {
        if (url.toLowerCase().includes(tM.pattern)) {
          suggestedUrl = url.replace(new RegExp(tM.pattern, "i"), tM.replace);
          suggestions.push({
            url: suggestedUrl,
            label: isAr ? tM.labelAr : tM.labelEn
          });
        }
      }

      // Check for .cm typo specifically
      if (url.toLowerCase().endsWith(".cm") || url.toLowerCase().includes(".cm/")) {
        suggestedUrl = url.replace(/\.cm/i, ".com");
        suggestions.push({
          url: suggestedUrl,
          label: isAr ? "تصحيح خطأ الامتداد إلى .com" : "Correct domain extension to .com"
        });
      }

      // Suggest standard Search Engine as alternative resource
      const host = url.replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0] || "site";
      suggestions.push({
        url: `https://www.google.com/search?q=${encodeURIComponent(title || host)}`,
        label: isAr ? `البحث عن "${title || host}" على جوجل` : `Search Google for "${title || host}"`
      });

      return {
        diagnosis,
        suggestions: suggestions.slice(0, 3)
      };
    }
  }

  // 6. Translator (Arabic to English)
  static async translateText(text: string): Promise<string> {
    try {
      const response = await fetch("/api/gemini/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      });
      if (response.ok) {
        const data = await response.json();
        return data.translatedText || "";
      }
      throw new Error("Proxy translation failed");
    } catch (err) {
      console.warn("API Service fallback triggered for translateText:", err);
      // Client-side very basic text fallback
      return text + "\n[Offline translation fallback]";
    }
  }
}
