/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Bookmark, EmailContact, CategoryType } from "../types";
import { trackedFetch } from "./telemetry";

export function getDomain(url: string): string {
  try {
    const u = new URL(url);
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

export class AIService {
  static async analyzeUrl(
    url: string,
    language: string = "ar"
  ): Promise<{ title: string; description: string; category: CategoryType; tags: string[]; faviconUrl: string }> {
    const response = await trackedFetch(
      "/api/gemini/analyze-url",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, language })
      },
      "ai"
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Analyze URL failed (${response.status})`);
    }
    return data;
  }

  static async verifyEmail(email: string): Promise<EmailVerificationResult> {
    const response = await trackedFetch(
      "/api/gemini/verify-email",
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
    const response = await trackedFetch(
      "/api/gemini/natural-search",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, bookmarks, emails, language })
      },
      "ai"
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Natural search failed (${response.status})`);
    }
    return {
      bookmarkIds: Array.isArray(data.bookmarkIds) ? data.bookmarkIds : [],
      emailIds: Array.isArray(data.emailIds) ? data.emailIds : []
    };
  }

  static async sendChatMessage(
    messages: { role: string; content: string }[],
    bookmarks: Bookmark[],
    emails: EmailContact[],
    language: string = "ar",
    model: string = "gemini"
  ): Promise<{ text: string; action?: string; payload?: any }> {
    const response = await trackedFetch(
      "/api/gemini/chat",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, bookmarks, emails, language, model })
      },
      "ai"
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Chat request failed (${response.status})`);
    }
    return data;
  }

  static async fixBrokenUrl(
    url: string,
    title: string,
    language: string = "ar"
  ): Promise<{ diagnosis: string; suggestions: { url: string; label: string }[] }> {
    const response = await trackedFetch(
      "/api/gemini/fix-broken-url",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, title, language })
      },
      "ai"
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Fix broken URL failed (${response.status})`);
    }
    return data;
  }

  static async translateText(text: string): Promise<string> {
    const response = await trackedFetch(
      "/api/gemini/translate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      },
      "ai"
    );
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `Translation failed (${response.status})`);
    }
    return data.translatedText || "";
  }
}
