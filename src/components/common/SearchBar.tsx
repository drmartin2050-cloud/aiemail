/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Bookmark, EmailContact } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { AIService } from "../../services/api";
import { useVoiceInput } from "../../hooks/useVoiceInput";
import { Search, X, Sparkles, Loader2, Mic, MicOff } from "lucide-react";

interface SearchBarProps {
  bookmarks: Bookmark[];
  emails: EmailContact[];
  onSearchResults: (bookmarkIds: string[] | null, emailIds: string[] | null, query: string) => void;
}

export function SearchBar({ bookmarks, emails, onSearchResults }: SearchBarProps) {
  const { t, language } = useLanguage();
  const isAr = language === "ar";
  const [query, setQuery] = useState("");
  const [aiSemanticToggle, setAiSemanticToggle] = useState(false);
  const [aiSearching, setAiSearching] = useState(false);
  const [aiSearchError, setAiSearchError] = useState<string | null>(null);

  const { isListening, isTranscribing, voiceError, toggleListening } = useVoiceInput({
    language,
    onTranscript: (spokenText) => {
      setQuery(spokenText);
    }
  });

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
          setAiSearchError(err?.message || (isAr ? "تعذر البحث الدلالي حالياً." : "Semantic AI search unavailable."));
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
  }, [query, bookmarks, emails, aiSemanticToggle, language, isAr, onSearchResults]);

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
            placeholder={
              isListening
                ? isAr
                  ? "🎤 تحدث الآن للبحث بالصوت..."
                  : "🎤 Speak now to search..."
                : isTranscribing
                ? isAr
                  ? "⏳ جاري تحويل الصوت إلى نص..."
                  : "⏳ Transcribing voice..."
                : t("searchPlaceholder")
            }
            className="w-full pl-12 pr-20 py-3.5 bg-gray-50 dark:bg-gray-850 border border-gray-200/50 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 transition font-sans rtl:pl-20 rtl:pr-12"
          />

          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 rtl:right-auto rtl:left-3">
            {query && (
              <button
                id="clear_search_query_btn"
                type="button"
                onClick={handleClear}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer transition p-1.5 rounded-lg hover:bg-gray-200/60 dark:hover:bg-gray-800"
                title={isAr ? "مسح البحث" : "Clear search"}
              >
                <X className="h-4 w-4" />
              </button>
            )}

            <button
              id="btn_voice_search_bar"
              type="button"
              onClick={toggleListening}
              disabled={isTranscribing}
              className={`p-1.5 rounded-lg transition cursor-pointer flex items-center justify-center ${
                isListening
                  ? "bg-rose-500 text-white animate-pulse shadow-sm"
                  : isTranscribing
                  ? "bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300"
                  : "text-gray-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 dark:text-gray-400"
              }`}
              title={
                isListening
                  ? isAr
                    ? "إيقاف البحث الصوتي"
                    : "Stop voice search"
                  : isAr
                  ? "بحث بالصوت (ميكروفون مجاني)"
                  : "Voice search"
              }
            >
              {isTranscribing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isListening ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* AI semantic search switch */}
        <button
          id="toggle_semantic_search_mode_btn"
          type="button"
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

      {(aiSearchError || voiceError) && (
        <p className="text-[11px] text-amber-600 dark:text-amber-400 px-2 font-sans">
          {voiceError || aiSearchError}
        </p>
      )}
    </div>
  );
}
