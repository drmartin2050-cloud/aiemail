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

function getAiHeaders(): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  try {
    const activeGroq = localStorage.getItem("sm_active_groq_token")?.trim();
    if (activeGroq) {
      headers["x-groq-api-key"] = activeGroq;
    }
    const activeModel = localStorage.getItem("sm_active_groq_model")?.trim();
    if (activeModel) {
      headers["x-groq-model"] = activeModel;
    }
  } catch {
    // Ignore storage errors
  }
  return headers;
}

export class AIService {
  static async analyzeUrl(
    url: string,
    language: string = "ar"
  ): Promise<{ title: string; description: string; category: CategoryType; tags: string[]; faviconUrl: string }> {
    const response = await trackedFetch(
      "/api/ai/analyze-url",
      {
        method: "POST",
        headers: getAiHeaders(),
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
    const response = await trackedFetch(
      "/api/ai/natural-search",
      {
        method: "POST",
        headers: getAiHeaders(),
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
    model: string = "auto"
  ): Promise<{ text: string; action?: string; payload?: any; modelUsed?: string }> {
    const response = await trackedFetch(
      "/api/ai/chat",
      {
        method: "POST",
        headers: getAiHeaders(),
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
      "/api/ai/fix-broken-url",
      {
        method: "POST",
        headers: getAiHeaders(),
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
      "/api/ai/translate",
      {
        method: "POST",
        headers: getAiHeaders(),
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

  static async verifyApiToken(payload: {
    provider: string;
    tokenValue: string;
    baseUrl?: string;
  }): Promise<{ valid: boolean; status: number | null; detail: string; checkedAt?: string }> {
    const response = await trackedFetch(
      "/api/tokens/verify",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      },
      "audit"
    );
    const data = await response.json().catch(() => ({}));
    return {
      valid: Boolean(data?.valid),
      status: typeof data?.status === "number" ? data.status : null,
      detail: data?.detail || (response.ok ? "OK" : `HTTP ${response.status}`),
      checkedAt: data?.checkedAt
    };
  }

  static async fetchGroqModels(customApiKey?: string): Promise<{ live: boolean; defaultModel: string; models: string[] }> {
    const headers = getAiHeaders();
    if (customApiKey?.trim()) {
      headers["x-groq-api-key"] = customApiKey.trim();
    }
    const response = await trackedFetch(
      "/api/ai/models",
      { method: "GET", headers },
      "ai"
    );
    const data = await response.json().catch(() => ({}));
    return {
      live: Boolean(data?.live),
      defaultModel: String(data?.defaultModel || "openai/gpt-oss-120b"),
      models: Array.isArray(data?.models) ? data.models : []
    };
  }
}
