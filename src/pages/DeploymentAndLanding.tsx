/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { Bookmark, CategoryType } from "../types";
import { RealTimeEmailManager } from "../components/emails/RealTimeEmailManager";
import {
  Cloud,
  Rocket,
  Layers,
  ExternalLink,
  Copy,
  CheckCircle2,
  BookmarkPlus,
  Trash2,
  Star,
  ShieldCheck,
  Terminal,
  Globe,
  Sparkles,
  FileCode2
} from "lucide-react";

interface DeploymentAndLandingProps {
  bookmarks?: Bookmark[];
  onSaveBookmark?: (
    b: Omit<Bookmark, "id" | "createdAt" | "updatedAt"> & { id?: string }
  ) => Promise<any>;
  onDeleteBookmark?: (id: string) => Promise<void>;
  onToggleBookmarkFavorite?: (b: Bookmark) => Promise<void>;
}

const FREE_CLOUD_PROVIDERS = [
  {
    id: "vercel",
    name: "Vercel",
    descAr: "استضافة مجانية لتطبيقات React و Vite و Next.js مع نشر تلقائي عبر GitHub.",
    descEn: "Free hosting for React, Vite & Next.js with instant GitHub CI/CD.",
    url: "https://vercel.com/signup",
    tier: "Free Hobby Tier"
  },
  {
    id: "firebase",
    name: "Firebase",
    descAr: "قاعدة بيانات Firestore ومصادقة Google واستضافة مجانية من Google.",
    descEn: "Firestore database, Google Auth, and fast static hosting.",
    url: "https://console.firebase.google.com/",
    tier: "Spark Free Plan"
  },
  {
    id: "supabase",
    name: "Supabase",
    descAr: "قاعدة بيانات PostgreSQL مجانية ومصادقة وتخزين ملفات.",
    descEn: "Managed PostgreSQL database, auth, and edge functions.",
    url: "https://supabase.com/dashboard",
    tier: "Free 500MB DB"
  },
  {
    id: "cloudflare",
    name: "Cloudflare Pages",
    descAr: "باندويث غير محدود ومجاني للمواقع الثابتة و Workers.",
    descEn: "Unlimited bandwidth static hosting & edge Workers.",
    url: "https://dash.cloudflare.com/",
    tier: "Unlimited Bandwidth"
  },
  {
    id: "render",
    name: "Render",
    descAr: "تشغيل خوادم Node.js و Express و Docker مجاناً.",
    descEn: "Free web services for Node.js, Express, and Docker containers.",
    url: "https://dashboard.render.com/",
    tier: "Free Web Service"
  },
  {
    id: "github",
    name: "GitHub",
    descAr: "استضافة الأكواد المصدرية مع Pages و Actions مجاناً.",
    descEn: "Source repositories, Actions CI/CD, and static Pages.",
    url: "https://github.com/signup",
    tier: "Free Unlimited Repos"
  }
];

const DEPLOY_GUIDES = [
  {
    platform: "Vercel",
    stepsAr: [
      "ارفع مشروعك إلى مستودع GitHub.",
      "ادخل إلى vercel.com واختر Import Project.",
      "اضبط أمر البناء على npm run build ومجلد الخرج على dist.",
      "أضف متغيرات البيئة مثل GROQ_API_KEY من إعدادات Vercel."
    ],
    stepsEn: [
      "Push your project to a GitHub repository.",
      "Open vercel.com and choose Import Project.",
      "Set Build Command to npm run build and Output Directory to dist.",
      "Add environment variables like GROQ_API_KEY in Project Settings."
    ],
    cli: "npm run build && npx vercel --prod"
  },
  {
    platform: "Render (Full-Stack Node/Express)",
    stepsAr: [
      "أنشئ Web Service جديدة مرتبطة بمستودع GitHub.",
      "Build Command: npm install && npm run build",
      "Start Command: npm start (يعمل عبر server.ts على البورت المحدد).",
      "أضف متغيرات البيئة مثل GROQ_API_KEY ثم اضغط Deploy."
    ],
    stepsEn: [
      "Create a new Web Service connected to your GitHub repo.",
      "Build Command: npm install && npm run build",
      "Start Command: npm start (runs server.ts).",
      "Set GROQ_API_KEY and other env vars, then click Deploy."
    ],
    cli: "npm install && npm run build && npm start"
  },
  {
    platform: "Cloudflare Pages",
    stepsAr: [
      "اختر Workers & Pages -> Create application -> Connect to Git.",
      "Build command: npm run build",
      "Build output directory: dist"
    ],
    stepsEn: [
      "Go to Workers & Pages -> Create application -> Connect to Git.",
      "Build command: npm run build",
      "Build output directory: dist"
    ],
    cli: "npm run build && npx wrangler pages deploy dist"
  }
];

export function DeploymentAndLanding({
  bookmarks = [],
  onSaveBookmark,
  onDeleteBookmark,
  onToggleBookmarkFavorite
}: DeploymentAndLandingProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";

  const [activeTab, setActiveTab] = useState<"cloud-portal" | "deploy" | "landing" | "architecture">(
    "cloud-portal"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [quickTitle, setQuickTitle] = useState("");
  const [quickUrl, setQuickUrl] = useState("");
  const [quickNote, setQuickNote] = useState("");
  const [savingQuick, setSavingQuick] = useState(false);
  const [quickSavedMsg, setQuickSavedMsg] = useState<string | null>(null);

  const copyText = (val: string, key: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const handleQuickBookmarkSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveBookmark || !quickUrl.trim()) return;
    setSavingQuick(true);
    setQuickSavedMsg(null);
    try {
      const normalizedUrl = quickUrl.trim().startsWith("http")
        ? quickUrl.trim()
        : `https://${quickUrl.trim()}`;
      const host = new URL(normalizedUrl).hostname;
      await onSaveBookmark({
        userId: "default-user",
        url: normalizedUrl,
        title: quickTitle.trim() || host,
        description: quickNote.trim() || `Saved from Cloud & Deployment hub (${host})`,
        category: CategoryType.TECH,
        tags: ["cloud", "deployment"],
        favorite: false,
        isBroken: false,
        faviconUrl: `https://www.google.com/s2/favicons?domain=${host}&sz=128`
      });
      setQuickTitle("");
      setQuickUrl("");
      setQuickNote("");
      setQuickSavedMsg(isAr ? "تم حفظ الموقع في قاعدة بياناتك بنجاح" : "Bookmark saved to your workspace");
    } finally {
      setSavingQuick(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Top Tabs Header */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">
              {isAr ? "مركز البريد الحقيقي والنشر السحابي" : "Real Temp Mail & Cloud Deployment Hub"}
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {isAr
                ? "بريد مؤقت حقيقي للتسجيل في المنصات مع أدلة نشر حقيقية وحفظ روابط المشاريع"
                : "Real disposable inboxes for platform sign-ups, authentic deployment guides, and project bookmarking"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            {
              id: "cloud-portal" as const,
              labelAr: "البريد الحقيقي والمنصات",
              labelEn: "Real Mail & Cloud Links",
              icon: Globe
            },
            {
              id: "deploy" as const,
              labelAr: "أدلة النشر الفعلي",
              labelEn: "Deployment Guides",
              icon: Rocket
            },
            {
              id: "landing" as const,
              labelAr: "نظرة على المنصة",
              labelEn: "Platform Overview",
              icon: Sparkles
            },
            {
              id: "architecture" as const,
              labelAr: "البنية التقنية",
              labelEn: "Tech Stack Blueprint",
              icon: FileCode2
            }
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isAr ? tab.labelAr : tab.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Real Temp Mail Vault + Real Cloud Sign-up Links + Live Quick Bookmark */}
      {activeTab === "cloud-portal" && (
        <div className="space-y-6">
          <RealTimeEmailManager language={language} />

          {/* Real Cloud Providers Directory */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-500" />
              {isAr ? "منصات السحابة والاستضافة المجانية (روابط حقيقية)" : "Official Free-Tier Cloud Platforms"}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {FREE_CLOUD_PROVIDERS.map((prov) => (
                <div
                  key={prov.id}
                  className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h3 className="text-sm font-bold text-gray-900 dark:text-white">{prov.name}</h3>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                        {prov.tier}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                      {isAr ? prov.descAr : prov.descEn}
                    </p>
                  </div>
                  <a
                    href={prov.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/30 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isAr ? "فتح الموقع الرسمي" : "Open Official Portal"}</span>
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Save to Workspace Bookmarks */}
          {onSaveBookmark && (
            <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <BookmarkPlus className="w-4 h-4 text-emerald-500" />
                {isAr ? "حفظ رابط مشروع أو لوحة تحكم مباشرة" : "Quick Save Project URL to Bookmarks"}
              </h2>
              <form onSubmit={handleQuickBookmarkSave} className="grid grid-cols-1 md:grid-cols-12 gap-3">
                <input
                  type="text"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder={isAr ? "اسم المشروع / المنصة" : "Project / Service title"}
                  className="md:col-span-3 px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none"
                />
                <input
                  type="text"
                  required
                  value={quickUrl}
                  onChange={(e) => setQuickUrl(e.target.value)}
                  placeholder="https://my-app.vercel.app"
                  className="md:col-span-4 px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none"
                />
                <input
                  type="text"
                  value={quickNote}
                  onChange={(e) => setQuickNote(e.target.value)}
                  placeholder={isAr ? "ملاحظة (اختياري)" : "Notes (optional)"}
                  className="md:col-span-3 px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={savingQuick}
                  className="md:col-span-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                >
                  {savingQuick ? "..." : isAr ? "حفظ" : "Save"}
                </button>
              </form>

              {quickSavedMsg && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{quickSavedMsg}</p>
              )}

              {bookmarks.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                  {bookmarks.slice(0, 6).map((bm) => (
                    <div
                      key={bm.id}
                      className="p-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40 flex items-center justify-between gap-2"
                    >
                      <a
                        href={bm.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-w-0 flex-1"
                      >
                        <p className="text-xs font-bold text-gray-900 dark:text-white truncate">{bm.title}</p>
                        <p className="text-[11px] text-indigo-600 dark:text-indigo-400 truncate" dir="ltr">
                          {bm.url}
                        </p>
                      </a>
                      <div className="flex items-center gap-1 shrink-0">
                        {onToggleBookmarkFavorite && (
                          <button
                            type="button"
                            onClick={() => onToggleBookmarkFavorite(bm)}
                            className={`p-1.5 rounded-lg ${
                              bm.favorite ? "text-amber-500" : "text-gray-400 hover:text-amber-500"
                            }`}
                          >
                            <Star className="w-3.5 h-3.5" fill={bm.favorite ? "currentColor" : "none"} />
                          </button>
                        )}
                        {onDeleteBookmark && (
                          <button
                            type="button"
                            onClick={() => onDeleteBookmark(bm.id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Deployment Guides */}
      {activeTab === "deploy" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {DEPLOY_GUIDES.map((guide) => (
            <div
              key={guide.platform}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-indigo-500" />
                  {guide.platform}
                </h3>
                <ol className="space-y-2 list-decimal list-inside text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                  {(isAr ? guide.stepsAr : guide.stepsEn).map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="p-3 rounded-xl bg-gray-950 text-emerald-400 font-mono text-[11px] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 truncate" dir="ltr">
                  <Terminal className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{guide.cli}</span>
                </div>
                <button
                  type="button"
                  onClick={() => copyText(guide.cli, `cli-${guide.platform}`)}
                  className="text-gray-300 hover:text-white shrink-0"
                >
                  {copiedKey === `cli-${guide.platform}` ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: Platform Overview */}
      {activeTab === "landing" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="max-w-2xl space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isAr ? "بيئة عمل متكاملة" : "Production Workspace"}
            </span>
            <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white">
              {isAr
                ? "إدارة ذكية للروابط وجهات الاتصال والبريد المؤقت الحقيقي"
                : "Smart Bookmark, Contact & Real Temp Mail Manager"}
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              {isAr
                ? "جميع الأدوات في التطبيق متصلة فعلياً بالخادم: تحليل المواقع والبحث والدردشة عبر Groq (نماذج GPT-OSS 120B / 20B و Qwen 3 المجانية مع تبديل تلقائي)، فحص DNS MX للبريد، فحص HTTP الفعلي للروابط المعطلة، سجل التوكينات ومفاتيح API، ومزامنة Firestore."
                : "Every module runs live against real services: Groq (GPT-OSS 120B / 20B & Qwen 3 free models with auto-fallback) URL/search/chat tools, live Token Vault verification, DNS MX checks, HTTP link checking, Mail.tm/GuerrillaMail proxies, and Firestore sync."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                titleAr: "فحص روابط حقيقي (HTTP/DNS)",
                titleEn: "Real HTTP/DNS Link Auditor",
                descAr: "يتحقق من استجابة كل رابط محفوظ فعلياً عبر الخادم مع حماية من الروابط الداخلية.",
                descEn: "Verifies saved URLs via real server-side HTTP probes with SSRF protection."
              },
              {
                titleAr: "خزنة بريد مؤقت متعددة الحسابات",
                titleEn: "Multi-Account Real Temp Mail",
                descAr: "إنشاء وتبديل وإعادة تسجيل الدخول لحسابات Mail.tm و GuerrillaMail واستخراج الأكواد والروابط.",
                descEn: "Create, switch, and re-authenticate Mail.tm & GuerrillaMail inboxes with OTP & link capture."
              },
              {
                titleAr: "مزامنة سحابية آمنة",
                titleEn: "Firestore Cloud Sync",
                descAr: "مزامنة فورية للروابط وجهات الاتصال والمجلدات والوسوم والبرومبتات عند تسجيل الدخول بـ Google.",
                descEn: "Real-time Firestore persistence across bookmarks, contacts, folders, tags, and prompts."
              }
            ].map((feat, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 space-y-1.5"
              >
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">
                  {isAr ? feat.titleAr : feat.titleEn}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                  {isAr ? feat.descAr : feat.descEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Tech Stack Blueprint */}
      {activeTab === "architecture" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-gray-900 dark:text-white">
            {isAr ? "البنية التقنية الفعلية للتطبيق" : "Actual Application Architecture"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 space-y-2">
              <p className="font-bold text-indigo-600 dark:text-indigo-400">Frontend (React 19 + Vite + Tailwind v4)</p>
              <ul className="space-y-1 text-gray-600 dark:text-gray-300 list-disc list-inside">
                <li>Firebase Auth (Google Sign-In) & Cloud Firestore Sync</li>
                <li>LocalStorage fallback & JSON/HTML import/export</li>
                <li>Multi-account Mail.tm + GuerrillaMail Vault</li>
                <li>Real-time Fetch Telemetry & Browser Storage Inspector</li>
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 space-y-2">
              <p className="font-bold text-emerald-600 dark:text-emerald-400">Backend (Express + Node.js on Port 3000)</p>
              <ul className="space-y-1 text-gray-600 dark:text-gray-300 list-disc list-inside">
                <li>Groq Cloud API (GPT-OSS 120B, GPT-OSS 20B, Llama 4 Scout & Qwen 3 with Auto-Fallback)</li>
                <li>Live Multi-Provider Token Verification (/api/tokens/verify)</li>
                <li>DNS MX email domain resolver (dns/promises)</li>
                <li>SSRF-guarded HTTP link reachability auditor (/api/check-urls)</li>
                <li>Mail.tm & GuerrillaMail secure API proxies</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
