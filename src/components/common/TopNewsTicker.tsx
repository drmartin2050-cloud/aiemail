/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { ExternalLink, Globe, Pause, Play, RefreshCw, Pencil, Check, X } from "lucide-react";

export interface WorldNewsArticle {
  id: string;
  title: string;
  url: string;
  source: string;
  publishedAt: string;
}

const FB_STORAGE_KEY = "sm_owner_facebook_url";
const DEFAULT_FACEBOOK_URL = "https://www.facebook.com/search/top/?q=Eissa%20Aly";

function sanitizeExternalHttpUrl(raw: string): string | null {
  try {
    const withProto = /^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`;
    const parsed = new URL(withProto);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function FacebookBadgeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M22.675 0h-21.35C.595 0 0 .593 0 1.326v21.348C0 23.406.595 24 1.326 24H12.82v-9.294H9.692V11.08h3.128V8.413c0-3.1 1.894-4.788 4.659-4.788 1.325 0 2.463.099 2.795.143v3.24l-1.918.001c-1.504 0-1.795.715-1.795 1.763v2.313h3.587l-.467 3.626h-3.12V24h6.116C23.406 24 24 23.406 24 22.674V1.326C24 .593 23.406 0 22.675 0z" />
    </svg>
  );
}

export function TopNewsTicker() {
  const { language, dir } = useLanguage();
  const isAr = language === "ar";

  const [news, setNews] = useState<WorldNewsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstCopyRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef<number>(0);
  const loopWidthRef = useRef<number>(0);
  const isPausedRef = useRef<boolean>(false);
  const isArRef = useRef<boolean>(isAr);

  useEffect(() => {
    isPausedRef.current = paused || isHovered;
  }, [paused, isHovered]);

  useEffect(() => {
    isArRef.current = isAr;
    offsetRef.current = isAr && loopWidthRef.current > 0 ? -loopWidthRef.current : 0;
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${offsetRef.current}px, 0, 0)`;
    }
  }, [isAr]);

  const [facebookUrl, setFacebookUrl] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(FB_STORAGE_KEY);
      return (saved && sanitizeExternalHttpUrl(saved)) || DEFAULT_FACEBOOK_URL;
    } catch {
      return DEFAULT_FACEBOOK_URL;
    }
  });
  const [editingFb, setEditingFb] = useState(false);
  const [fbDraft, setFbDraft] = useState(facebookUrl);
  const [fbError, setFbError] = useState<string | null>(null);

  const loadWorldNews = useCallback(
    async (forceRefresh: boolean = false) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/news/world?lang=${language === "en" ? "en" : "ar"}${forceRefresh ? "&refresh=1" : ""}`
        );
        const ct = res.headers.get("content-type") || "";
        if (res.ok && ct.includes("application/json")) {
          const data = await res.json();
          if (Array.isArray(data?.items) && data.items.length > 0) {
            setNews(data.items);
            setLoading(false);
            return;
          }
        }
      } catch {
        // Fallback for static hosts without Node /api/news/world
      }

      try {
        const gdeltRes = await fetch(
          "https://api.gdeltproject.org/api/v2/doc/doc?query=world&mode=ArtList&maxrecords=12&format=json"
        );
        if (gdeltRes.ok) {
          const gdeltJson: any = await gdeltRes.json();
          const articles = Array.isArray(gdeltJson?.articles) ? gdeltJson.articles : [];
          const mapped: WorldNewsArticle[] = articles
            .filter((a: any) => a?.title && sanitizeExternalHttpUrl(a?.url || ""))
            .map((a: any, idx: number) => ({
              id: `gdelt-${idx}`,
              title: String(a.title).trim(),
              url: sanitizeExternalHttpUrl(a.url)!,
              source: String(a.domain || "World News"),
              publishedAt: String(a.seendate || "")
            }));
          if (mapped.length > 0) {
            setNews(mapped);
          }
        }
      } catch {
        // Silent failure; owner Facebook link remains interactive
      } finally {
        setLoading(false);
      }
    },
    [language]
  );

  useEffect(() => {
    loadWorldNews(false);
    const interval = setInterval(() => loadWorldNews(false), 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [loadWorldNews]);

  useEffect(() => {
    const measure = () => {
      const copyEl = firstCopyRef.current;
      if (!copyEl) return;
      const w = copyEl.getBoundingClientRect().width;
      if (w > 0) {
        const wasZero = loopWidthRef.current === 0;
        loopWidthRef.current = w;
        if (wasZero && isArRef.current) {
          offsetRef.current = -w;
        } else if (offsetRef.current <= -w || offsetRef.current >= 0) {
          offsetRef.current = isArRef.current ? -w : 0;
        }
      }
    };

    measure();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (ro && firstCopyRef.current) {
      ro.observe(firstCopyRef.current);
    }
    return () => ro?.disconnect();
  }, [news, loading, language]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    const SPEED_PX_PER_SEC = 52;

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const trackEl = trackRef.current;
      const w = loopWidthRef.current;

      if (trackEl && w > 0 && !isPausedRef.current) {
        if (isArRef.current) {
          offsetRef.current += SPEED_PX_PER_SEC * dt;
          if (offsetRef.current >= 0) {
            offsetRef.current -= w;
          }
        } else {
          offsetRef.current -= SPEED_PX_PER_SEC * dt;
          if (offsetRef.current <= -w) {
            offsetRef.current += w;
          }
        }
        trackEl.style.transform = `translate3d(${offsetRef.current.toFixed(2)}px, 0, 0)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleSaveFacebookUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const valid = sanitizeExternalHttpUrl(fbDraft);
    if (!valid) {
      setFbError(isAr ? "أدخل رابط فيسبوك صحيح يبدأ بـ https://" : "Enter a valid https:// Facebook URL");
      return;
    }
    setFacebookUrl(valid);
    localStorage.setItem(FB_STORAGE_KEY, valid);
    setFbError(null);
    setEditingFb(false);
  };

  return (
    <div
      id="top_world_news_ticker"
      dir={dir}
      className="relative z-45 h-10 bg-slate-900 text-slate-100 border-b border-slate-800 flex items-center justify-between px-3 gap-2 select-none"
    >
      {/* Start Zone: Pinned Owner Facebook Link + Quick URL Editor */}
      <div className="flex items-center gap-1.5 shrink-0 bg-slate-800/90 border border-slate-700 rounded-lg px-2.5 py-1">
        <a
          id="link_owner_facebook_pinned"
          href={facebookUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={
            isAr
              ? "زيارة صفحة عيسى علي على فيسبوك"
              : "Visit Eissa Aly on Facebook"
          }
          className="flex items-center gap-1.5 text-xs font-extrabold text-white hover:text-sky-300 transition-colors whitespace-nowrap"
        >
          <FacebookBadgeIcon className="h-3.5 w-3.5 text-sky-400 shrink-0" />
          <span>عيسى علي</span>
          <span className="text-slate-400" aria-hidden="true">
            ·
          </span>
          <span dir="ltr" className="font-sans tracking-tight text-sky-200">
            Eissa Aly
          </span>
        </a>

        <button
          id="btn_edit_owner_facebook_url"
          type="button"
          onClick={() => {
            setFbDraft(facebookUrl);
            setFbError(null);
            setEditingFb((v) => !v);
          }}
          title={isAr ? "تعديل رابط صفحة فيسبوك" : "Edit Facebook page URL"}
          className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white transition cursor-pointer"
        >
          <Pencil className="h-3 w-3" />
        </button>
      </div>

      {/* Inline Facebook URL Editor Popover */}
      {editingFb && (
        <form
          onSubmit={handleSaveFacebookUrl}
          className="absolute top-11 start-3 z-50 bg-white dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl p-3 w-80 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold">
              {isAr ? "رابط صفحة فيسبوك (عيسى علي)" : "Eissa Aly Facebook Page URL"}
            </span>
            <button
              type="button"
              onClick={() => setEditingFb(false)}
              className="text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            type="url"
            dir="ltr"
            value={fbDraft}
            onChange={(e) => setFbDraft(e.target.value)}
            placeholder="https://www.facebook.com/your.profile"
            className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs font-mono"
            autoFocus
          />
          {fbError && <p className="text-[11px] text-rose-600 font-semibold">{fbError}</p>}
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditingFb(false)}
              className="px-2.5 py-1 rounded-lg border border-gray-200 dark:border-gray-700 text-[11px] font-bold cursor-pointer"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Check className="h-3 w-3" />
              <span>{isAr ? "حفظ الرابط" : "Save"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Middle Zone: Continuous GPU-Composited Scrolling Marquee Viewport */}
      <div
        dir="ltr"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="sm-ticker-viewport min-w-0 flex-1 overflow-hidden relative flex items-center h-full"
      >
        <div
          ref={trackRef}
          className="flex items-center whitespace-nowrap will-change-transform"
        >
          {[0, 1].map((dupIndex) => (
            <div
              key={dupIndex}
              ref={dupIndex === 0 ? firstCopyRef : undefined}
              className="flex items-center gap-6 pr-6 shrink-0"
              aria-hidden={dupIndex === 1}
            >
              {/* Moving Owner Profile Link inside ticker */}
              <a
                href={facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                dir={isAr ? "rtl" : "ltr"}
                tabIndex={dupIndex === 1 ? -1 : undefined}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-300 hover:text-amber-200 transition-colors"
              >
                <FacebookBadgeIcon className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <span>عيسى علي — Eissa Aly</span>
                <span className="text-[11px] font-medium text-sky-300 underline underline-offset-2">
                  {isAr ? "(فيسبوك)" : "(Facebook)"}
                </span>
              </a>

              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>

              {loading && news.length === 0 ? (
                <span
                  dir={isAr ? "rtl" : "ltr"}
                  className="text-xs text-slate-400 flex items-center gap-1.5"
                >
                  <Globe className="h-3.5 w-3.5 text-sky-400" />
                  <span>
                    {isAr ? "جاري جلب أهم الأخبار العالمية المباشرة..." : "Loading live world headlines..."}
                  </span>
                </span>
              ) : (
                news.map((item) => (
                  <React.Fragment key={`${dupIndex}-${item.id}`}>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir={isAr ? "rtl" : "ltr"}
                      tabIndex={dupIndex === 1 ? -1 : undefined}
                      title={`${item.source}: ${item.title}`}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-200 hover:text-white transition-colors group"
                    >
                      <span className="text-[11px] font-bold text-emerald-400 shrink-0">
                        {item.source}:
                      </span>
                      <span className="group-hover:underline underline-offset-2">{item.title}</span>
                      <ExternalLink className="h-3 w-3 text-slate-400 group-hover:text-sky-300 shrink-0" />
                    </a>
                    <span className="text-slate-600" aria-hidden="true">
                      /
                    </span>
                  </React.Fragment>
                ))
              )}
            </div>
          ))}
        </div>
      </div>

      {/* End Zone: Pause/Play & Refresh News Controls */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          id="btn_toggle_news_ticker_pause"
          type="button"
          onClick={() => setPaused((p) => !p)}
          title={paused ? (isAr ? "تشغيل الشريط" : "Resume ticker") : isAr ? "إيقاف الشريط" : "Pause ticker"}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer"
        >
          {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
        </button>
        <button
          id="btn_refresh_world_news"
          type="button"
          disabled={loading}
          onClick={() => loadWorldNews(true)}
          title={isAr ? "تحديث الأخبار العالمية" : "Refresh world news"}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition cursor-pointer disabled:opacity-40"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>
    </div>
  );
}
