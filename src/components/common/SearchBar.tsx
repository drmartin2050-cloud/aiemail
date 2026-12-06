/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Bookmark, EmailContact } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { AIService } from "../../services/api";
import { Search, X, Sparkles, Loader2 } from "lucide-react";

interface SearchBarProps {
  bookmarks: Bookmark[];
  emails: EmailContact[];
  onSearchResults: (bookmarkIds: string[] | null, emailIds: string[] | null, query: string) => void;
}

export function SearchBar({ bookmarks, emails, onSearchResults }: SearchBarProps) {
  const { t, language } = useLanguage();
  const [query, setQuery] = useState("");
  const [aiSemanticToggle, setAiSemanticToggle] = useState(false);
  const [aiSearching, setAiSearching] = useState(false);
  const [aiSearchError, setAiSearchError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim().toLowerCase();

    if (!trimmed) {
      setAiSearchError(null);
      setAiSearching(false);
      onSearchResults(null, null, "");
      return;
    }

    const matchingBookmarks = bookmarks.filter((b) => {
      const matchTitle = (b.title || "").toLowerCase().includes(trimmed);
      const matchUrl = (b.url || "").toLowerCase().includes(trimmed);
      const matchDesc = (b.description || "").toLowerCase().includes(trimmed);
      const matchTags = (b.tags || []).some((tag) => tag.toLowerCase().includes(trimmed));
      const matchCat = (b.category || "").toLowerCase().includes(trimmed);

      return matchTitle || matchUrl || matchDesc || matchTags || matchCat;
    });

    const matchingEmails = emails.filter((e) => {
      const matchName = (e.name || "").toLowerCase().includes(trimmed);
      const matchMail = (e.email || "").toLowerCase().includes(trimmed);
      const matchCompany = (e.company || "").toLowerCase().includes(trimmed);
      const matchNotes = (e.notes || "").toLowerCase().includes(trimmed);
      const matchTags = (e.tags || []).some((tag) => tag.toLowerCase().includes(trimmed));

      return matchName || matchMail || matchCompany || matchNotes || matchTags;
    });

    const bIds = matchingBookmarks.map((b) => b.id);
    const eIds = matchingEmails.map((e) => e.id);

    onSearchResults(bIds, eIds, query);

    if (!aiSemanticToggle) {
      setAiSearchError(null);
      setAiSearching(false);
      return;
    }

    let cancelled = false;
    setAiSearching(true);
    setAiSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const semantic = await AIService.naturalSearch(query.trim(), bookmarks, emails, language);
        if (cancelled) return;
        const mergedBIds = Array.from(new Set([...bIds, ...semantic.bookmarkIds]));
        const mergedEIds = Array.from(new Set([...eIds, ...semantic.emailIds]));
        onSearchResults(mergedBIds, mergedEIds, query);
      } catch (err: any) {
        if (!cancelled) {
          setAiSearchError(err?.message || (language === "ar" ? "تعذر البحث الدلالي عبر Groq AI." : "Semantic Groq AI search unavailable."));
        }
      } finally {
        if (!cancelled) {
          setAiSearching(false);
        }
      }
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, bookmarks, emails, aiSemanticToggle, language, onSearchResults]);

  // Handle hotkey focus on search (/ or s)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.key === "/" || e.key === "s" || e.key === "س") && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        const searchInput = document.getElementById("universal_search_input");
        if (searchInput) searchInput.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleClear = () => {
    setQuery("");
    setAiSearchError(null);
  };

  return (
    <div id="search_bar_wrapper" className="space-y-2">
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-center gap-3 justify-between">
        <div className="relative flex-1 w-full" id="search_input_container">
          <Search className="absolute left-4.5 top-1/2 -translate-y-1/2 text-gray-400 h-4.5 w-4.5 rtl:left-auto rtl:right-4.5" />
          <input
            type="text"
            id="universal_search_input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="w-full pl-12 pr-10 py-3.5 bg-gray-50 dark:bg-gray-850 border border-gray-200/50 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition font-sans rtl:pl-10 rtl:pr-12"
          />
          {query && (
            <button
              id="clear_search_query_btn"
              onClick={handleClear}
              className="absolute right-4.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer transition p-1 rounded-md hover:bg-gray-200/50 dark:hover:bg-gray-800 rtl:right-auto rtl:left-4.5"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* AI semantic search switch */}
        <button
          id="toggle_semantic_search_mode_btn"
          onClick={() => setAiSemanticToggle(!aiSemanticToggle)}
          className={`px-4 py-3.5 rounded-xl border text-xs font-sans font-bold flex items-center justify-center gap-2 cursor-pointer transition select-none w-full md:w-auto shrink-0 ${
            aiSemanticToggle
              ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-600/10"
              : "border-gray-205 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-850"
          }`}
        >
          {aiSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{t("searchToggleAi")}</span>
        </button>
      </div>

      {aiSearchError && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 px-2 font-sans">
          {aiSearchError}
        </p>
      )}
    </div>
  );
}
