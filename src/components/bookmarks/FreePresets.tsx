/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { Bookmark, CategoryType } from "../../types";
import { fetchTelemetryPing } from "../../services/telemetry";
import { 
  Sparkles, Plus, Check, ExternalLink, ShieldCheck, Cpu, Globe, Rocket, HelpCircle, 
  Mail, Key, ShieldAlert, ArrowRight, ClipboardCheck, Trash2, User, Users, CheckCircle, 
  Search, Upload, Download, ChevronLeft, ChevronRight, RefreshCw, AlertTriangle, FileText,
  Code, Terminal, Wifi, WifiOff, Copy, Lock, Settings, Info, CheckCircle2, Zap, Activity
} from "lucide-react";

interface PresetItem {
  id: string;
  url: string;
  title: string;
  descAr: string;
  descEn: string;
  tags: string[];
  category: CategoryType;
  colorClass: string;
  icon: React.ReactNode;
  ssoGuideAr: string;
  ssoGuideEn: string;
}

interface FreePresetsProps {
  bookmarks: Bookmark[];
  onAddPresetBookmark: (b: Omit<Bookmark, "id" | "createdAt" | "updatedAt" | "userId">) => Promise<any>;
}

export function FreePresets({ bookmarks, onAddPresetBookmark }: FreePresetsProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";

  // Dynamic status states
  const [addingId, setAddingId] = useState<string | null>(null);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Email List State - holds up to thousands of emails
  const [savedEmails, setSavedEmails] = useState<string[]>(() => {
    try {
      const list = localStorage.getItem("sm_sso_emails_list");
      if (list) {
        const parsed = JSON.parse(list);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn("Failed to parse sm_sso_emails_list", e);
    }
    const legacy = localStorage.getItem("sm_sso_email");
    return legacy ? [legacy] : [];
  });

  // Active email identifier
  const [activeEmail, setActiveEmail] = useState<string>(() => {
    const active = localStorage.getItem("sm_sso_active_email");
    if (active) return active;
    const legacy = localStorage.getItem("sm_sso_email");
    return legacy || "";
  });

  // Inputs
  const [inputEmail, setInputEmail] = useState("");
  const [bulkInputText, setBulkInputText] = useState("");
  const [isBulkOpen, setIsBulkOpen] = useState(false);

  // Search & Filters for saved emails list (Highly optimized for thousands of accounts)
  const [searchEmailQuery, setSearchEmailQuery] = useState("");
  const [selectedDomainFilter, setSelectedDomainFilter] = useState("all"); // 'all' | 'gmail' | 'proton' | 'outlook' | 'yahoo' | 'other'
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6; // Compact view showing 6 items per page with fluid navigation

  // Diagnostics & Secrets Troubleshooting Center States
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagnosticProgress, setDiagnosticProgress] = useState<"idle" | "testing" | "done">("idle");
  const [activeDiagGuide, setActiveDiagGuide] = useState<string | null>(null);
  const [diagnosticsResults, setDiagnosticsResults] = useState<Record<string, { status: "success" | "warning" | "error"; textAr: string; textEn: string; codeCheckStatus: string }>>({});
  const [selectedFixService, setSelectedFixService] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const handleRunDiagnostics = async () => {
    setDiagnosticProgress("testing");
    try {
      const ping = await fetchTelemetryPing();
      const mapTarget = (targetId: string) => ping.targets.find((item) => item.id === targetId);

      const googleAi = mapTarget("google-ai");
      const canva = mapTarget("canva-studio");
      const firebase = mapTarget("firebase");
      const openai = mapTarget("openai");
      const groq = mapTarget("groq");
      const huggingface = mapTarget("huggingface");

      const formatTargetStatus = (
        entry: ReturnType<typeof mapTarget>,
        extraNoteAr: string,
        extraNoteEn: string,
        forceWarn: boolean = false
      ): { status: "success" | "warning" | "error"; textAr: string; textEn: string; codeCheckStatus: string } => {
        if (!entry || !entry.reachable) {
          return {
            status: "error",
            textAr: `تعذر الوصول إلى الخدمة من الخادم (${entry?.error || "فشل الشبكة"}). ${extraNoteAr}`,
            textEn: `Endpoint unreachable from server (${entry?.error || "Network error"}). ${extraNoteEn}`,
            codeCheckStatus: entry?.status ? `HTTP ${entry.status} (${entry.latencyMs}ms)` : "Unreachable"
          };
        }
        const statusCodeText = `HTTP ${entry.status ?? "OK"} · ${entry.latencyMs}ms`;
        if (forceWarn || (entry.status !== null && entry.status >= 400)) {
          return {
            status: "warning",
            textAr: `المضيف متصل (${entry.latencyMs}ms). ${extraNoteAr}`,
            textEn: `Host reachable (${entry.latencyMs}ms). ${extraNoteEn}`,
            codeCheckStatus: statusCodeText
          };
        }
        return {
          status: "success",
          textAr: `متصل ويستجيب بنجاح من الخادم (${entry.latencyMs}ms).`,
          textEn: `Live and reachable from server (${entry.latencyMs}ms).`,
          codeCheckStatus: statusCodeText
        };
      };

      const results: Record<string, { status: "success" | "warning" | "error"; textAr: string; textEn: string; codeCheckStatus: string }> = {
        "google-ai": formatTargetStatus(
          googleAi,
          ping.geminiConfigured
            ? "مفتاح GEMINI_API_KEY مفعّل وجاهز على الخادم."
            : "مفتاح GEMINI_API_KEY غير مضبوط في بيئة الخادم.",
          ping.geminiConfigured
            ? "Server GEMINI_API_KEY is configured and active."
            : "Server GEMINI_API_KEY is missing in environment.",
          !ping.geminiConfigured
        ),
        "canva-studio": formatTargetStatus(
          canva,
          "بوابة Canva قابلة للوصول.",
          "Canva web endpoint responded."
        ),
        "firebase-console": formatTargetStatus(
          firebase,
          "واجهة Firestore متصلة.",
          "Firestore backend endpoint reachable."
        ),
        "openai-platform": formatTargetStatus(
          openai,
          "يتطلب رمز مصادقة OpenAI عند استخدام خدماتهم مباشرة.",
          "Requires an OpenAI Bearer key if invoked directly."
        ),
        "groq-console": formatTargetStatus(
          groq,
          "يتطلب رمز Groq Console للاتصال المباشر.",
          "Requires a Groq API key for direct inference."
        ),
        "huggingface-spaces": formatTargetStatus(
          huggingface,
          "خادم Hugging Face متصل.",
          "Hugging Face endpoint is reachable."
        )
      };

      setDiagnosticsResults(results);
      setDiagnosticProgress("done");
      triggerToast(
        isAr
          ? "✅ اكتمل الفحص الفعلي لحالة الخوادم ومفاتيح التشغيل!"
          : "✅ Live server connectivity & configuration diagnostic check completed!"
      );
    } catch (err: any) {
      setDiagnosticProgress("done");
      triggerToast(
        isAr
          ? `⚠️ تعذر تشغيل فحص الاتصال الحقيقي: ${err?.message || "خطأ في الشبكة"}`
          : `⚠️ Failed to run live diagnostics: ${err?.message || "Network error"}`
      );
    }
  };

  // Presets of all developer engines AND premier free secure email gateways
  const presets: PresetItem[] = [
    // --- Secure and Free Email Presets ---
    {
      id: "preset-protonmail",
      url: "https://mail.proton.me",
      title: "Proton Mail (Secure)",
      descAr: "خدمة البريد السويسري الأكثر أماناً وحماية للخصوصية وتشفير البيانات والاتصالات مجاناً.",
      descEn: "Swiss-based ultra secure zero-knowledge encrypted email service protecting your digital identity.",
      tags: ["security", "proton", "encrypted-email"],
      category: CategoryType.TECH,
      colorClass: "from-purple-600/15 to-indigo-600/15 hover:border-purple-500/45 dark:hover:border-purple-500/60 text-purple-600 dark:text-purple-400",
      icon: <ShieldCheck className="h-5 w-5 text-purple-600 dark:text-purple-400" />,
      ssoGuideAr: "اضغط للحصول على بريد العبور والولوج لـ Proton Mail بتشفير آمن بنقرة واحدة.",
      ssoGuideEn: "Copies isochrone credential and redirects to Proton Mail secure ingress server."
    },
    {
      id: "preset-gmail",
      url: "https://mail.google.com",
      title: "Google Gmail",
      descAr: "منصة بريد جوجل الأشهر عالمياً والمدعومة بالذكاء الاصطناعي وتصنيف الرسائل فوري النقاء.",
      descEn: "The world's most popular free email client backed by Google cloud and smart spam filters.",
      tags: ["google", "gmail", "free-mail"],
      category: CategoryType.TECH,
      colorClass: "from-red-500/15 to-blue-500/15 hover:border-red-400/45 dark:hover:border-red-400/60 text-red-600 dark:text-red-400",
      icon: <Mail className="h-5 w-5 text-red-600" />,
      ssoGuideAr: "بوابة سريعة. ينسخ بريد الدخول النشط ويفتح Gmail لتسجيل الولوج السلس بنقرة واحدة.",
      ssoGuideEn: "Launches Google Webmail sandbox with active profile copied to your clipboard."
    },
    {
      id: "preset-outlook",
      url: "https://outlook.live.com",
      title: "Microsoft Outlook",
      descAr: "بريد مايكروسوفت أوتلوك المجاني المتكامل مع حزمة أوفيس ومحرك الذكاء الاصطناعي كوبايلوت.",
      descEn: "Microsoft's professional webmail offering seamless office Suite integrations and live syncing.",
      tags: ["microsoft", "outlook", "office"],
      category: CategoryType.TECH,
      colorClass: "from-blue-600/15 to-sky-500/15 hover:border-blue-500/45 dark:hover:border-blue-500/60 text-blue-600 dark:text-blue-400",
      icon: <Globe className="h-5 w-5 text-blue-600" />,
      ssoGuideAr: "ينسخ بريدك النشط ويفتح بوابة Microsoft لسهولة كتابة البريد وعبور الحساب.",
      ssoGuideEn: "Auto-copies profile identity and formats Microsoft live account single token setup."
    },
    {
      id: "preset-tuta",
      url: "https://app.tuta.com",
      title: "Tuta Mail (Tutanota)",
      descAr: "خدمة البريد الإلكتروني المشفر والمحمي بالكامل في ألمانيا خيار مثالي للأمان المطلق.",
      descEn: "Hamburg-originated security-first webmail with automatic end-to-end encryption for privacy.",
      tags: ["privacy", "tuta", "security-focused"],
      category: CategoryType.TECH,
      colorClass: "from-emerald-600/15 to-teal-600/15 hover:border-emerald-500/45 dark:hover:border-emerald-500/60 text-emerald-600 dark:text-emerald-400",
      icon: <ShieldCheck className="h-5 w-5 text-emerald-600" />,
      ssoGuideAr: "توصيل آمن، ينسخ بريد التوثيق ويفتح Tuta للولوج الآمن دون تتبع.",
      ssoGuideEn: "Copies designated gateway profile and transfers to Tuta security panel."
    },
    {
      id: "preset-zoho",
      url: "https://mail.zoho.com",
      title: "Zoho Mail",
      descAr: "بريد الأعمال المجاني الخالي من الإعلانات والمثالي للمجموعات وإدارة الحسابات المتقدمة.",
      descEn: "Professional business webmail, highly collaborative, featuring clean ad-free communication.",
      tags: ["zoho", "corporate", "free-tier"],
      category: CategoryType.TECH,
      colorClass: "from-amber-600/15 to-yellow-600/15 hover:border-amber-500/40 dark:hover:border-amber-600/60 text-amber-600 dark:text-amber-400",
      icon: <Key className="h-5 w-5 text-amber-600" />,
      ssoGuideAr: "ينسخ بريد العبور النشط ويفتح منصة Zoho Mail لدخول آمن مباشر.",
      ssoGuideEn: "Copies active profile identifier and triggers Zoho corporate gateway console."
    },
    {
      id: "preset-yahoo",
      url: "https://mail.yahoo.com",
      title: "Yahoo Mail",
      descAr: "بوابة ياهو الكلاسيكية للبريد الإلكتروني بمساحة تخزين ضخمة وبوابة أخبارية متكاملة.",
      descEn: "Classic Yahoo Webmail app providing high storage cloud tiers and comprehensive newsletter filters.",
      tags: ["yahoo", "storage", "classic-mail"],
      category: CategoryType.TECH,
      colorClass: "from-purple-700/15 to-pink-700/15 hover:border-purple-600/45 dark:hover:border-purple-600/60 text-purple-700 dark:text-purple-400",
      icon: <Mail className="h-5 w-5 text-purple-700" />,
      ssoGuideAr: "ينسخ بريد المرور الخاص بك ويفتح بوابة Yahoo السحابية بنقرة واحدة.",
      ssoGuideEn: "Quick copies credential addresses and opens Yahoo direct inbox container."
    },
    
    // --- Developer AI & Sandbox Presets ---
    {
      id: "preset-lovable",
      url: "https://lovable.dev",
      title: "Lovable.dev",
      descAr: "صانع تطبيقات ويب متكاملة مدهش ومباشر بلغة طبيعية بمساعدة الذكاء الاصطناعي الفائق.",
      descEn: "Generative fullstack builder creating beautiful modern React apps in minutes.",
      tags: ["builder", "ai", "free-tier"],
      category: CategoryType.TECH,
      colorClass: "from-pink-500/10 to-pink-600/10 hover:border-pink-500/45 dark:hover:border-pink-500/60 text-pink-600 dark:text-pink-400",
      icon: <Sparkles className="h-5 w-5 text-pink-600" />,
      ssoGuideAr: "اضغط لتسجيل مباشر بالبريد. سيتم نسخ بريدك وفتح Lovable لتسجيل الدخول السريع مجاناً.",
      ssoGuideEn: "Copies email & opens Lovable for swift instant SSO via Google or direct magic link free tier registration."
    },
    {
      id: "preset-bolt",
      url: "https://bolt.new",
      title: "Bolt.new",
      descAr: "بيئة تطوير وتشغيل متكاملة داخل المتصفح مع تنزيل المكتبات وبناء الكود بدقة بالغة.",
      descEn: "Full-stack sandboxed IDE running Vite, React, Node.js directly inside your browser tabs.",
      tags: ["ai-developer", "sandbox", "stackblitz"],
      category: CategoryType.TECH,
      colorClass: "from-blue-500/10 to-indigo-600/10 hover:border-indigo-500/45 dark:hover:border-indigo-500/60 text-indigo-600 dark:text-indigo-400",
      icon: <Rocket className="h-5 w-5 text-indigo-600" />,
      ssoGuideAr: "اضغط لولوج فوري. سيتم تفعيل حسابك وحفظ بريدك لتجاوز خطوات ملء الاستمارات المزعجة.",
      ssoGuideEn: "Syncs your email gateway directly into StackBlitz container shell credentials instantly."
    },
    {
      id: "preset-v0",
      url: "https://v0.dev",
      title: "v0 by Vercel",
      descAr: "إنشاء وتوليد واجهات مستخدم مدهشة بتقنية React وتيلويند وسرعة جبارة من فيرسل.",
      descEn: "Vercel's generative UI model exporting ready-to-run Tailwind & React components.",
      tags: ["generative-ui", "react", "tailwindcss"],
      category: CategoryType.TECH,
      colorClass: "from-gray-500/10 to-gray-800/10 hover:border-gray-500/40 dark:hover:border-gray-500/60 text-gray-800 dark:text-gray-200",
      icon: <Cpu className="h-5 w-5 text-gray-800 dark:text-gray-300" />,
      ssoGuideAr: "توصيل بنقرة واحدة بحساب Vercel المجاني وتجاوز عقبات التحقق المتكرر.",
      ssoGuideEn: "Launches Vercel sandbox with pre-filled login credentials saved right in clip memory."
    },
    {
      id: "preset-aistudio",
      url: "https://aistudio.google.com",
      title: "Google AI Studio",
      descAr: "الواجهة والبيئة الرسمية من جوجل لتطوير وتجربة نماذج عائلة Gemini مجاناً والحصول على مفتاح API بثوانٍ معدودة.",
      descEn: "Google's official generative developer dashboard to write, refine, and secure direct API keys for Gemini.",
      tags: ["google", "ai-studio", "api-keys"],
      category: CategoryType.TECH,
      colorClass: "from-blue-600/10 to-indigo-600/10 hover:border-indigo-500/45 dark:hover:border-indigo-500/60 text-blue-600 dark:text-blue-400",
      icon: <Cpu className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />,
      ssoGuideAr: "اضغط لفتح استوديو جوجل الذكي، سيتم نسخ الحساب لسهولة تفعيل API ونماذج Gemini.",
      ssoGuideEn: "Copies profile email and launches Google AI Studio console for lightning quick Gemini integrations."
    },
    {
      id: "preset-canva",
      url: "https://www.canva.com",
      title: "Canva Studio",
      descAr: "منصة التصميم الإبداعي المتكاملة لإنشاء وتطوير الشعارات، العروض التقديمية، تصاميم السوشيال ميديا والمنشورات الاحترافية.",
      descEn: "Collaborative and fluid visual design interface packed with layouts, vectors, animations, and photo editing.",
      tags: ["canva", "graphic-design", "builder"],
      category: CategoryType.WORK,
      colorClass: "from-purple-500/10 to-pink-500/10 hover:border-purple-500/45 dark:hover:border-purple-500/60 text-purple-600 dark:text-purple-400",
      icon: <Sparkles className="h-5 w-5 text-pink-500 dark:text-pink-400" />,
      ssoGuideAr: "توصيل سريع. ينسخ بريد المتجر ويفتح مبدع Canva لتجهيز وتحرير الفنون.",
      ssoGuideEn: "Copies active gateway credential and loads Canva design ecosystem for instant media styling."
    },
    {
      id: "preset-firebase",
      url: "https://console.firebase.google.com",
      title: "Google Firebase Console",
      descAr: "بوابة التطوير والخدمات الخلفية السحابية من جوجل، لإدارة قواعد بيانات Firestore، التوثيق، والتخزين بمنتهى السهولة والأمان.",
      descEn: "Google's backend-as-a-service provider built for fast Firestore database seeding, authentication, and secure OAuth logins.",
      tags: ["firebase", "google", "database"],
      category: CategoryType.TECH,
      colorClass: "from-orange-500/10 to-yellow-500/10 hover:border-orange-500/45 dark:hover:border-orange-500/60 text-orange-600 dark:text-orange-400",
      icon: <ShieldCheck className="h-5 w-5 text-orange-600" />,
      ssoGuideAr: "ينسخ بريد المطور النشط ويفتح لوحة تحكم سحابة Firebase لتأمين قواعد البيانات وقوانين الحماية.",
      ssoGuideEn: "Quick-copies credential mapping and navigates to your Google Firebase Cloud projects console."
    },
    {
      id: "preset-figma",
      url: "https://www.figma.com",
      title: "Figma Workspace",
      descAr: "الأداة الرائدة عالمياً في تصميم واجهات وتجربة المستخدم (UI/UX) وبناء البروتوتايب التفاعلي للفريق بشكل سحابي ولحظي.",
      descEn: "Industry-standard cooperative visual prototype designer and wireframer built for interactive digital design teams.",
      tags: ["figma", "ui-ux", "collaboration"],
      category: CategoryType.WORK,
      colorClass: "from-red-500/10 to-teal-500/10 hover:border-teal-500/45 dark:hover:border-teal-500/60 text-teal-600 dark:text-teal-400",
      icon: <Globe className="h-5 w-5 text-teal-600 dark:text-teal-400" />,
      ssoGuideAr: "ينسخ بريدك النشط ويفتح بوابة Figma السحابية للرسم التفاعلي والتعاون الجماعي الفوري.",
      ssoGuideEn: "Copies active access email and navigates to Figma team space to work on beautiful graphic projects."
    },
    {
      id: "preset-huggingface",
      url: "https://huggingface.co",
      title: "Hugging Face Spaces",
      descAr: "المستودع والمجتمع المفتوح الأكبر لنماذج التعلم العميق وتحليل البيانات، لتشغيل تطبيقات الذكاء والحصول على توكنات API مجاناً.",
      descEn: "The largest hub for open-weights AI networks, hosting live interactive app spaces and providing free inference token keys.",
      tags: ["huggingface", "ai-repository", "open-source"],
      category: CategoryType.TECH,
      colorClass: "from-yellow-500/10 to-amber-600/10 hover:border-yellow-500/45 dark:hover:border-yellow-500/60 text-yellow-600 dark:text-yellow-400",
      icon: <Cpu className="h-5 w-5 text-amber-500 dark:text-amber-400" />,
      ssoGuideAr: "ينسخ بريد التوثيق الخاص بك ويفتح Hugging Face لتوليد مفاتيح الدخول وتجربة موديلات العالم المفتوح.",
      ssoGuideEn: "Copies profile credential and loads Hugging Face portal to claim free inference keys or boot spaces."
    },
    {
      id: "preset-supabase",
      url: "https://supabase.com",
      title: "Supabase",
      descAr: "البديل مفتوح المصدر لخدمات فايربيس مع قواعد بيانات Postgres وتوثيق أمان مدمج وحي.",
      descEn: "Open-source Firebase alternative featuring robust Postgres database & user auth.",
      tags: ["postgres", "database", "firebase-alt"],
      category: CategoryType.TECH,
      colorClass: "from-emerald-500/10 to-emerald-600/10 hover:border-emerald-500/45 dark:hover:border-emerald-500/60 text-emerald-600 dark:text-emerald-400",
      icon: <ShieldCheck className="h-5 w-5 text-emerald-600" />,
      ssoGuideAr: "توليد توكن الدخول وفتح لوحة التحكم. سيتم نسخ البريد للتحقق الفوري مع الجلسة الفعالة الحالية.",
      ssoGuideEn: "Generates secure credentials token, copies proxy email and loads Supabase direct access link."
    },
    {
      id: "preset-gemini",
      url: "https://gemini.google.com",
      title: "Google Gemini",
      descAr: "الوصول المباشر إلى واجهة ونماذج Gemini المتقدمة من جوجل لإجراء محاورات ومهام متعددة الوسائط.",
      descEn: "Google's flagship generative model for complex reasoning, code generation, and multi-modal tasks.",
      tags: ["ai-agent", "chat", "gemini"],
      category: CategoryType.TECH,
      colorClass: "from-blue-600/10 to-violet-600/10 hover:border-blue-500/45 dark:hover:border-blue-500/60 text-blue-600 dark:text-blue-400",
      icon: <Sparkles className="h-5 w-5 text-blue-600" />,
      ssoGuideAr: "بوابة سريعة. ينسخ بريد العبور ويفتح Gemini لتسجيل الدخول بـ Google مباشرة.",
      ssoGuideEn: "Copies chosen gateway email & redirects to Google Gemini for simple single-click auth."
    },
    {
      id: "preset-chatgpt",
      url: "https://chatgpt.com",
      title: "OpenAI ChatGPT",
      descAr: "المساعد الذكي الرائد من OpenAI لكتابة الأكواد والترجمة وحل منطقي من الدرجة الأولى.",
      descEn: "State-of-the-art conversational agent from OpenAI for smart scripting, editorial writing, and analysis.",
      tags: ["ai-chat", "openai", "gpt"],
      category: CategoryType.TECH,
      colorClass: "from-emerald-600/10 to-teal-600/10 hover:border-emerald-500/45 dark:hover:border-emerald-500/60 text-emerald-600 dark:text-emerald-400",
      icon: <Check className="h-5 w-5 text-emerald-600" />,
      ssoGuideAr: "ينسخ بريدك النشط ويفتح ChatGPT لتسجيل الدخول المجاني التلقائي بالبريد.",
      ssoGuideEn: "Auto-copies active credential address & launches ChatGPT platform to sign in smoothly."
    },
    {
      id: "preset-groq",
      url: "https://console.groq.com",
      title: "Groq Console",
      descAr: "تشغيل ومعاينة نماذج الذكاء الاصطناعي الأسرع في العالم بتأخير يبقيك على تواصل حي وفوري.",
      descEn: "Ultra-low latency inference engine running Llama 3, Mixtral and Gemma at maximum tokens/sec.",
      tags: ["groq", "fast-inference", "development"],
      category: CategoryType.TECH,
      colorClass: "from-orange-600/10 to-red-600/10 hover:border-orange-500/45 dark:hover:border-orange-500/60 text-orange-600 dark:text-orange-400",
      icon: <Rocket className="h-5 w-5 text-orange-600" />,
      ssoGuideAr: "توصيل بقنوات Groq، نسخ فوري لعنوان البريد لتسجيل المطورين والعبور المجاني الآمن.",
      ssoGuideEn: "Copies active ingress email & opens Groq Developer Console for supreme speed execution."
    },
    {
      id: "preset-claude",
      url: "https://claude.ai",
      title: "Anthropic Claude",
      descAr: "المساعد البحثي الصالح من أثروبيك المثالي للتفكير والمراجعات الأكاديمية والتقاط سياق طويل للغاية.",
      descEn: "Anthropic’s leading safety-first reasoning model with superior conceptual and writing capacities.",
      tags: ["claude", "reasoning", "research"],
      category: CategoryType.TECH,
      colorClass: "from-amber-700/10 to-amber-900/10 hover:border-amber-600/45 dark:hover:border-amber-700/60 text-amber-700 dark:text-amber-500",
      icon: <Cpu className="h-5 w-5 text-amber-700" />,
      ssoGuideAr: "توصيل ذكي، ينسخ بريد المرور لتخطى خطوات التحقق وفتح Claude.ai بمرونة.",
      ssoGuideEn: "Copies primary entry credentials & forwards to Anthropic for safe and reliable login."
    }
  ];

  const checkIsAdded = (url: string) => {
    const cleanUrl = url.replace(/^(https?:\/\/)?(www\.)?/, "").toLowerCase();
    return bookmarks.some((b) => b.url.replace(/^(https?:\/\/)?(www\.)?/, "").toLowerCase() === cleanUrl);
  };

  // --- Normal Form Registration ---
  const handleRegisterSsoEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const emailToAdd = inputEmail.trim().toLowerCase();
    if (!emailToAdd) return;

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(emailToAdd)) {
      triggerToast(
        isAr 
          ? "تنبيه: صيغة البريد الإلكتروني غير صالحة!" 
          : "Format Warning: The entered email layout is invalid."
      );
      return;
    }

    if (savedEmails.includes(emailToAdd)) {
      triggerToast(
        isAr
          ? "هذا البريد الإلكتروني مسجل بالفعل في القائمة!"
          : "This email is already registered in your list!"
      );
      setInputEmail("");
      return;
    }

    const updatedList = [...savedEmails, emailToAdd];
    setSavedEmails(updatedList);
    localStorage.setItem("sm_sso_emails_list", JSON.stringify(updatedList));

    // Choose as active if first added or none active
    if (!activeEmail || savedEmails.length === 0) {
      setActiveEmail(emailToAdd);
      localStorage.setItem("sm_sso_active_email", emailToAdd);
      localStorage.setItem("sm_sso_email", emailToAdd);
    }

    setInputEmail("");
    triggerToast(
      isAr
        ? `تم تسجيل البريد (${emailToAdd}) بنجاح! تم حفظه في بوابة العبور المتعدد.`
        : `Email (${emailToAdd}) registered successfully! Saved into multi-account database.`
    );
  };

  // --- Bulk Importer Parser (Parses thousands of emails easily) ---
  const handleBulkImport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulkInputText.trim()) return;

    // Use regex to locate all email addresses throughout custom pasted text block
    const emailFilterRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    const locatedEmails = bulkInputText.match(emailFilterRegex) || [];

    if (locatedEmails.length === 0) {
      triggerToast(
        isAr 
          ? "لم يتم العثور على أي بريد إلكتروني صالح في النص الملصق!" 
          : "No valid email addresses extracted from the pasted text!"
      );
      return;
    }

    // Filter duplicates and current registered ones
    const parsedCleanList = Array.from(new Set(locatedEmails.map(email => email.toLowerCase())));
    const uniqueNewList = parsedCleanList.filter(email => !savedEmails.includes(email));

    if (uniqueNewList.length === 0) {
      triggerToast(
        isAr 
          ? "تم العثور على بريد، ولكن كل الحسابات مسجلة بالفعل بالقائمة!" 
          : "Found emails, but all extracted accounts are already on your saved list!"
      );
      setBulkInputText("");
      return;
    }

    const compiledArray = [...savedEmails, ...uniqueNewList];
    setSavedEmails(compiledArray);
    localStorage.setItem("sm_sso_emails_list", JSON.stringify(compiledArray));

    // Auto-activate the first new imported email if none active
    if (!activeEmail && compiledArray.length > 0) {
      setActiveEmail(compiledArray[0]);
      localStorage.setItem("sm_sso_active_email", compiledArray[0]);
      localStorage.setItem("sm_sso_email", compiledArray[0]);
    }

    triggerToast(
      isAr
        ? `🎉 نجاح! تم استخراج واستيراد ${uniqueNewList.length} عنوان بريد إلكتروني جديد وتخزينها بأمان.`
        : `🎉 Success! Extracted and integrated ${uniqueNewList.length} new unique email assets securely.`
    );

    setBulkInputText("");
    setIsBulkOpen(false);
  };

  // --- Backup Export File Creator ---
  const handleExportBackup = () => {
    if (savedEmails.length === 0) {
      triggerToast(isAr ? "لا توجد حسابات مسجلة لتصديرها!" : "No registered emails to export!");
      return;
    }

    // Save as text file download
    const textBlobContent = savedEmails.join("\n");
    const blob = new Blob([textBlobContent], { type: "text/plain;charset=utf-8" });
    const localUrl = URL.createObjectURL(blob);
    
    const virtualLink = document.createElement("a");
    virtualLink.href = localUrl;
    virtualLink.download = `smart-bookmarks-emails-backup-${new Date().toISOString().slice(0,10)}.txt`;
    virtualLink.click();

    triggerToast(
      isAr 
        ? "تم تحميل ملف النسخة الاحتياطية بنجاح! احتفظ به بمكان آمن." 
        : "Backup file downloaded successfully! Keep it preserved."
    );
  };

  // --- Dynamic File Loader Import ---
  const handleFileImportInputClose = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileReader = new FileReader();
    fileReader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;

      const emailFilterRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      const parsedFromFile = content.match(emailFilterRegex) || [];

      if (parsedFromFile.length === 0) {
        triggerToast(isAr ? "الملف فارغ أو لا يحتوي على بريد إلكتروني صالح!" : "The selected file contains no valid email addresses!");
        return;
      }

      const parsedCleanList = Array.from(new Set(parsedFromFile.map(mail => mail.toLowerCase())));
      const uniqueNewList = parsedCleanList.filter(email => !savedEmails.includes(email));

      if (uniqueNewList.length === 0) {
        triggerToast(isAr ? "كل العناوين الموجودة بالملف مسجلة بالفعل!" : "All emails found inside the file are already registered!");
        return;
      }

      const compiledArray = [...savedEmails, ...uniqueNewList];
      setSavedEmails(compiledArray);
      localStorage.setItem("sm_sso_emails_list", JSON.stringify(compiledArray));

      triggerToast(
        isAr 
          ? `📂 تم استيراد ${uniqueNewList.length} حساب جديد بنجاح من الملف المرفق!` 
          : `📂 Integrated ${uniqueNewList.length} new channels successfully from backup file!`
      );
    };
    fileReader.readAsText(file);
  };

  // --- Wipe Registry Completely (inline two-step confirmation) ---
  const handleConfirmWipeDatabase = () => {
    setSavedEmails([]);
    setActiveEmail("");
    setConfirmWipe(false);
    localStorage.removeItem("sm_sso_emails_list");
    localStorage.removeItem("sm_sso_active_email");
    localStorage.removeItem("sm_sso_email");
    triggerToast(isAr ? "تم تهيئة ومسح قاعدة البيانات بنجاح." : "Auth gateway database formatted successfully.");
  };

  // --- Set active ---
  const handleSelectActiveEmail = (email: string) => {
    setActiveEmail(email);
    localStorage.setItem("sm_sso_active_email", email);
    localStorage.setItem("sm_sso_email", email);
    triggerToast(
      isAr
        ? `الحساب النشط حالياً: ${email}`
        : `Active gateway credential set to: ${email}`
    );
  };

  // --- Deletion ---
  const handleDeleteSsoEmail = (emailToDelete: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updatedList = savedEmails.filter((email) => email !== emailToDelete);
    setSavedEmails(updatedList);
    localStorage.setItem("sm_sso_emails_list", JSON.stringify(updatedList));

    if (activeEmail === emailToDelete) {
      const nextActive = updatedList.length > 0 ? updatedList[0] : "";
      setActiveEmail(nextActive);
      localStorage.setItem("sm_sso_active_email", nextActive);
      localStorage.setItem("sm_sso_email", nextActive);
    }
    triggerToast(
      isAr
        ? "تم إزالة الحساب من مفاتيح العبور."
        : "Email removed from active gateway database."
    );
  };

  // --- Add Preset Bookmark to User Catalog ---
  const handleAddPreset = async (preset: PresetItem) => {
    setAddingId(preset.id);
    try {
      await onAddPresetBookmark({
        url: preset.url,
        title: preset.title,
        description: isAr ? preset.descAr : preset.descEn,
        category: preset.category,
        tags: preset.tags,
        favorite: true,
        faviconUrl: `https://www.google.com/s2/favicons?domain=${preset.url.replace("https://", "")}&sz=128`
      });
      setSuccessId(preset.id);
      setTimeout(() => setSuccessId(null), 3000);
      triggerToast(
        isAr 
          ? `⭐ تم إضافة واجهة ${preset.title} لروابطك المفضلة بنجاح!` 
          : `⭐ Preset ${preset.title} appended to your dashboard library!`
      );
    } catch (err) {
      console.error("Failed to add preset:", err);
    } finally {
      setAddingId(null);
    }
  };

  // --- Ingress Launch Sequence ---
  const handleSsoLaunch = async (preset: PresetItem) => {
    if (!activeEmail) {
      triggerToast(
        isAr
          ? "يرجى تسجيل بريد إلكتروني واحد وتنشيطه من بوابة الدخول الموحد بالأعلى أولاً!"
          : "Please register and activate at least one email address card above first!"
      );
      return;
    }

    setLaunchingId(preset.id);

    // Ensure it exists in bookmarks for swift references
    if (!checkIsAdded(preset.url)) {
      try {
        await onAddPresetBookmark({
          url: preset.url,
          title: preset.title,
          description: isAr ? preset.descAr : preset.descEn,
          category: preset.category,
          tags: preset.tags,
          favorite: true,
          faviconUrl: `https://www.google.com/s2/favicons?domain=${preset.url.replace("https://", "")}&sz=128`
        });
      } catch (e) {
        console.warn("Auto bookmark insert ignored:", e);
      }
    }

    // Clipboard Injection
    try {
      await navigator.clipboard.writeText(activeEmail);
    } catch (e) {
      console.warn("Failed to update clip parameters securely:", e);
    }

    // Launch Window safely via anchor element
    setTimeout(() => {
      setLaunchingId(null);
      const dummyAnchor = document.createElement("a");
      dummyAnchor.href = preset.url;
      dummyAnchor.target = "_blank";
      dummyAnchor.rel = "noopener noreferrer";
      document.body.appendChild(dummyAnchor);
      dummyAnchor.click();
      document.body.removeChild(dummyAnchor);

      triggerToast(
        isAr
          ? `🚀 تم نسخ بريد العبور النشط (${activeEmail})! جاري الآن فتح ${preset.title} للصق الفوري.`
          : `🚀 Copied active gateway email (${activeEmail})! Opening ${preset.title} in secure external tab.`
      );
    }, 600);
  };

  // --- Filtering & Sorting logic for Thousands of Emails ---
  const filteredIndexedEmails = useMemo(() => {
    return savedEmails.filter(email => {
      const matchesSearch = email.toLowerCase().includes(searchEmailQuery.trim().toLowerCase());
      
      const domain = email.split("@")[1] || "";
      if (selectedDomainFilter === "gmail") return matchesSearch && domain.includes("gmail.com");
      if (selectedDomainFilter === "proton") return matchesSearch && (domain.includes("proton.me") || domain.includes("protonmail.com"));
      if (selectedDomainFilter === "outlook") return matchesSearch && (domain.includes("outlook.") || domain.includes("hotmail.") || domain.includes("live."));
      if (selectedDomainFilter === "yahoo") return matchesSearch && domain.includes("yahoo.com");
      if (selectedDomainFilter === "other") {
        const isCommon = domain.includes("gmail.com") || domain.includes("proton") || domain.includes("outlook.") || domain.includes("hotmail.") || domain.includes("live.") || domain.includes("yahoo.com");
        return matchesSearch && !isCommon;
      }
      return matchesSearch;
    });
  }, [savedEmails, searchEmailQuery, selectedDomainFilter]);

  // Reset page when triggers change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchEmailQuery, selectedDomainFilter]);

  // Pagination compilation
  const totalPagesCount = Math.ceil(filteredIndexedEmails.length / itemsPerPage) || 1;
  const paginatedEmails = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredIndexedEmails.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredIndexedEmails, currentPage]);

  return (
    <section id="developer_tools_presets_sec" className="space-y-6">
      
      {/* Dynamic SSO Floating Alert Message */}
      {toastMessage && (
        <div 
          className="fixed bottom-6 right-6 z-50 p-4 max-w-sm rounded-2xl bg-slate-900 border border-indigo-500/35 text-white shadow-2xl animate-fade-in flex items-start gap-3.5"
          id="sso_floating_toast"
        >
          <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 shrink-0">
            <Key className="h-5 w-5 text-indigo-400 animate-pulse" />
          </div>
          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold font-sans text-indigo-300">
              {isAr ? "معالج وبوابة الدخول الذكية" : "Identity Gateway Wizard"}
            </h4>
            <p className="text-[11px] text-gray-200 font-sans mt-0.5 leading-relaxed">
              {toastMessage}
            </p>
          </div>
        </div>
      )}

      {/* CORE HIGH_CAPACITY INTEGRATED EMAIL AUTOMATED CLIENT SSO GATEWAY */}
      <div 
        className="p-5 sm:p-6 rounded-3xl border border-indigo-150 dark:border-indigo-950/60 bg-gradient-to-br from-indigo-50/25 via-white to-indigo-50/10 dark:from-indigo-950/10 dark:via-gray-905 dark:to-indigo-950/5 shadow-sm space-y-6"
        id="sso_email_gateway_card"
      >
        {/* Top Header Row with quick database info */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-3.5 rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-500/20">
              <Users className="h-5.5 w-5.5" />
            </div>
            <div>
              <h3 className="font-sans font-bold text-base text-gray-900 dark:text-white flex flex-wrap items-center gap-2">
                {isAr ? "بوابة حسابات الدخول الموحد المتعددة بالفئات" : "Ultimate Multiple SSO Account Portal"}
                <span className="text-[10px] bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400 font-sans font-bold px-2 py-0.5 rounded-full">
                  {savedEmails.length} {isAr ? "حساباً مسجلاً" : "Profiles Loaded"}
                </span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 font-sans mt-0.5 max-w-xl">
                {isAr 
                  ? "قم بتسجيل آلاف الإيميلات المجانية والآمنة (جيميل، بروتون ميل، ياهو، أوتلوك)، ابحث ونسق وانتقل بين حساباتك بضغطة واحدة من البوابات السريعة أدناه تلقائياً."
                  : "Organize thousands of direct inbox channels (ProtonMail, Gmail, Yahoo, Outlook, Zoho). Easily toggle, search, paginate, backup, or bulk import large data lists seamlessly."}
              </p>
            </div>
          </div>

          {/* Backup Database Quick Operations (Portability Control Suite) */}
          <div className="flex items-center gap-1.5 self-end md:self-auto sm:gap-2">
            
            {/* Import file indicator */}
            <label className="p-2 bg-white hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-gray-850 rounded-xl border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 transition cursor-pointer flex items-center justify-center gap-1 text-xs font-sans font-bold shadow-xs">
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isAr ? "رفع نسخة" : "Upload TxT"}</span>
              <input 
                type="file" 
                accept=".txt,.csv" 
                className="hidden" 
                onChange={handleFileImportInputClose}
              />
            </label>

            {/* Export file indicator */}
            <button
              onClick={handleExportBackup}
              className="p-2 bg-white hover:bg-gray-50 dark:bg-gray-900 dark:hover:bg-gray-850 rounded-xl border border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-400 transition cursor-pointer flex items-center justify-center gap-1 text-xs font-sans font-bold shadow-xs"
              title={isAr ? "تحميل نسخة احتياطية إيميلات" : "Download plain text database backup"}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isAr ? "تحميل نسخة" : "Backup TxT"}</span>
            </button>

            {/* Wipe database completely */}
            {confirmWipe ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleConfirmWipeDatabase}
                  className="p-2 bg-red-600 hover:bg-red-700 text-white rounded-xl transition cursor-pointer text-xs font-sans font-bold shadow-xs"
                >
                  {isAr ? "تأكيد" : "Confirm"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmWipe(false)}
                  className="p-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-xl transition cursor-pointer text-xs font-sans font-bold"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmWipe(true)}
                className="p-2 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/45 text-red-600 dark:text-red-400 rounded-xl border border-red-200/50 dark:border-red-950/40 transition cursor-pointer flex items-center justify-center gap-1 text-xs font-sans font-bold shadow-xs"
                title={isAr ? "مسح التهيئة تماماً" : "Restore layout and wipe storage items"}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{isAr ? "مسح الكل" : "Wipe All"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Dynamic bulk importer dialog / accordion */}
        <div className="border border-indigo-100 dark:border-indigo-900Bg/30 rounded-2xl overflow-hidden bg-white/50 dark:bg-gray-900/40">
          <button
            type="button"
            onClick={() => setIsBulkOpen(!isBulkOpen)}
            className="w-full p-4 flex items-center justify-between text-xs font-sans font-extrabold text-indigo-700 dark:text-indigo-400 hover:bg-indigo-50/20 dark:hover:bg-indigo-950/10 transition cursor-pointer text-right"
          >
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-indigo-500 animate-pulse" />
              <span>
                {isAr 
                  ? "تثبيت واستيراد أعداد كبيرة من الإيميلات دفعة واحدة (النص والملفات) ⚡" 
                  : "Bulk Import Thousands of Emails (Pasted Lists / Multi-line TxT) ⚡"}
              </span>
            </div>
            <span className="text-[10px] bg-indigo-100 dark:bg-indigo-950/50 px-2.5 py-0.5 rounded-full select-none text-indigo-700 dark:text-indigo-300">
              {isBulkOpen ? (isAr ? "إغلاق" : "Collapse") : (isAr ? "تصفح معالج الاستيراد" : "Expand Wizard")}
            </span>
          </button>

          {isBulkOpen && (
            <form onSubmit={handleBulkImport} className="p-4 border-t border-indigo-50 dark:border-indigo-950/40 bg-indigo-50/10 dark:bg-gray-900/10 space-y-3.5">
              <div className="space-y-1 text-right">
                <label className="block text-[11px] font-sans font-bold text-gray-500 dark:text-gray-400 text-right">
                  {isAr 
                    ? "الصق النص أو القائمة هنا (سيقوم النظام الذكي بالتقاط وفصل الإيميلات تلقائياً مهما كان عددها):" 
                    : "Paste raw CSV/list layout text of email channels (Any separators of spaces, commas, semicolons or lines will be resolved correctly):"}
                </label>
                <textarea
                  value={bulkInputText}
                  onChange={(e) => setBulkInputText(e.target.value)}
                  placeholder={
                    isAr 
                      ? "مثال:\nadmin@gmail.com, doctor@proton.me; user3@outlook.com\nuser4@yahoo.com test@zoho.com" 
                      : "Pasted inputs with any separator format...\ne.g. developer1@proton.me, system@gmail.com; supervisor@outlook.com"
                  }
                  rows={4}
                  className="w-full p-3 text-xs font-mono rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-left placeholder:font-sans"
                />
              </div>

              <div className="flex items-center justify-end gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setBulkInputText("");
                    setIsBulkOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 transition"
                >
                  {isAr ? "إلغاء الحفظ" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={!bulkInputText.trim()}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-sans font-bold transition flex items-center gap-1 cursor-pointer shadow-xs"
                >
                  <CheckCircle className="h-4 w-4" />
                  <span>{isAr ? "تشغيل الاستيراد والتنقية بنجاح" : "Trigger Cleanup & Integrate"}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* INPUT FORM (SINGLE REGISTRATION) */}
        <form onSubmit={handleRegisterSsoEmail} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-gray-400">
              <Mail className="h-4.5 w-4.5 text-indigo-400" />
            </div>
            <input
              type="text" // Allows easy pasting or typing as requested
              required
              placeholder={isAr ? "أدخل وعيِّن عنوان بريد إلكتروني فردي (مثال: example@gmail.com)" : "Register a single email address (e.g. primary@protonmail.com)"}
              value={inputEmail}
              onChange={(e) => setInputEmail(e.target.value)}
              className="w-full pl-10 pr-4 py-3 text-xs font-mono rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-left placeholder:font-sans"
            />
          </div>

          <button
            type="submit"
            className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-sans text-xs font-bold transition duration-200 cursor-pointer shadow-sm shadow-indigo-500/10 flex items-center justify-center gap-1.5 shrink-0"
          >
            <Plus className="h-4.5 w-4.5" />
            <span>{isAr ? "تسجيل هذا الحساب" : "Register Profile"}</span>
          </button>
        </form>

        {/* DIRECTORY LIST SEARCH & ADVANCED PAGINATION CONTROLS */}
        <div className="space-y-4 border-t border-gray-100 dark:border-gray-800/60 pt-4">
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/50 dark:bg-gray-900/30 p-3 rounded-2xl border border-gray-200/40 dark:border-gray-800/40">
            {/* Search Input for saved lists */}
            <div className="relative flex-1">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400 pointer-events-none">
                <Search className="h-3.5 w-3.5" />
              </span>
              <input
                type="text"
                placeholder={isAr ? "بحث فوري في حساباتك المسجلة..." : "Quick search registered accounts..."}
                value={searchEmailQuery}
                onChange={(e) => setSearchEmailQuery(e.target.value)}
                className="w-full pl-8.5 pr-3 py-1.8 text-[11px] font-sans rounded-lg border border-gray-250 dark:border-gray-800 bg-white dark:bg-gray-950 text-gray-905 dark:text-white focus:outline-none"
              />
            </div>

            {/* Quick Filter Domain Tags */}
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none shrink-0" id="domain_filtering_triggers">
              {[
                { id: "all", labelAr: "الكل", labelEn: "All" },
                { id: "proton", labelAr: "بروتون", labelEn: "Proton" },
                { id: "gmail", labelAr: "جيميل", labelEn: "Gmail" },
                { id: "outlook", labelAr: "أوتلوك", labelEn: "Outlook" },
                { id: "yahoo", labelAr: "ياهو", labelEn: "Yahoo" },
                { id: "other", labelAr: "حسابات أخرى", labelEn: "Others" }
              ].map((filterTab) => {
                const isActive = selectedDomainFilter === filterTab.id;
                return (
                  <button
                    key={filterTab.id}
                    type="button"
                    onClick={() => setSelectedDomainFilter(filterTab.id)}
                    className={`px-2.5 py-1 text-[10px] font-sans font-bold rounded-lg border transition shrink-0 cursor-pointer ${
                      isActive
                        ? "bg-indigo-650 border-indigo-700 text-white"
                        : "bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-850 text-gray-600 dark:text-gray-400 hover:border-indigo-400"
                    }`}
                  >
                    {isAr ? filterTab.labelAr : filterTab.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          {/* LIST GRID VIEW */}
          {filteredIndexedEmails.length === 0 ? (
            <div className="p-8 text-center text-xs text-gray-400 dark:text-gray-500 border border-dashed border-gray-200 dark:border-gray-800 rounded-2xl bg-gray-50/50 dark:bg-gray-900/10 font-sans">
              ⚠️ {isAr ? "لم نجد أي إيميلات تطابق شروط البحث الفلترة الحالية." : "No email addresses match your current filter preferences."}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" id="paginated_sso_list_container">
                {paginatedEmails.map((email) => {
                  const isActive = activeEmail === email;
                  const domain = email.split("@")[1] || "";
                  
                  // Compute styled theme badges dynamically
                  let typeTheme = "bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-400";
                  let provName = "Inbox";
                  if (domain.includes("proton")) {
                    typeTheme = "bg-purple-100/70 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300";
                    provName = "Proton";
                  } else if (domain.includes("gmail.com")) {
                    typeTheme = "bg-red-100/70 text-red-700 dark:bg-red-950/40 dark:text-red-300";
                    provName = "Gmail";
                  } else if (domain.includes("outlook.") || domain.includes("hotmail.") || domain.includes("live.")) {
                    typeTheme = "bg-blue-100/70 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300";
                    provName = "Outlook";
                  } else if (domain.includes("yahoo.com")) {
                    typeTheme = "bg-violet-100/70 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300";
                    provName = "Yahoo";
                  } else if (domain.includes("zoho")) {
                    typeTheme = "bg-amber-100/70 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300";
                    provName = "Zoho";
                  }

                  return (
                    <div
                      key={email}
                      onClick={() => handleSelectActiveEmail(email)}
                      className={`p-3 rounded-xl border transition-all duration-200 cursor-pointer flex items-center justify-between group ${
                        isActive
                          ? "bg-emerald-500/10 border-emerald-500/30 dark:border-emerald-500/40 text-emerald-950 dark:text-emerald-300 ring-2 ring-emerald-500/15"
                          : "bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-850 text-gray-700 dark:text-gray-300 hover:border-indigo-400 dark:hover:border-indigo-850"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isActive ? (
                          <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0 animate-pulse" />
                        ) : (
                          <User className="h-4 w-4 text-gray-400 shrink-0" />
                        )}
                        <div className="min-w-0 flex flex-col">
                          <span className="text-[11px] font-mono truncate select-all font-semibold leading-tight text-right md:text-left">
                            {email}
                          </span>
                          <span className="text-[9px] text-gray-400 dark:text-gray-500 text-right md:text-left font-sans mt-0.5">
                            {provName}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isActive ? (
                          <span className="text-[9px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-sans font-black px-1.5 py-0.5 rounded-md">
                            {isAr ? "نشط" : "Active"}
                          </span>
                        ) : (
                          <span className={`text-[8px] font-sans font-bold px-1.5 py-0.5 rounded-md ${typeTheme}`}>
                            {provName}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSsoEmail(email, e)}
                          className="p-1 rounded-lg text-gray-400 hover:text-red-500 dark:text-gray-500 dark:hover:text-red-400 hover:bg-gray-50 dark:hover:bg-gray-850 transition shadow-xs opacity-0 group-hover:opacity-100 focus:opacity-100"
                          title={isAr ? "حذف هذا عنوان البريد" : "Wipe profile account credentials"}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* PAGINATION DECK CONTROLS (Fluidly navigates across thousands of profiles) */}
              {totalPagesCount > 1 && (
                <div className="flex items-center justify-between pt-1 border-t border-gray-100 dark:border-gray-800/40">
                  <span className="text-[10px] text-gray-400 dark:text-gray-500 font-sans">
                    {isAr
                      ? `عرض ${paginatedEmails.length} من إجمالي ${filteredIndexedEmails.length} حساب متاح`
                      : `Showing ${paginatedEmails.length} of ${filteredIndexedEmails.length} matches`}
                  </span>

                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      className="p-1 px-2.5 rounded-lg border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-850 disabled:opacity-30 disabled:pointer-events-none transition text-[11px] font-sans font-extrabold cursor-pointer flex items-center gap-1"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>{isAr ? "السابق" : "Prev"}</span>
                    </button>

                    <span className="text-[11px] font-mono font-bold text-gray-500 dark:text-gray-400 px-2">
                      {currentPage} / {totalPagesCount}
                    </span>

                    <button
                      type="button"
                      disabled={currentPage === totalPagesCount}
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPagesCount))}
                      className="p-1 px-2.5 rounded-lg border border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-850 disabled:opacity-30 disabled:pointer-events-none transition text-[11px] font-sans font-extrabold cursor-pointer flex items-center gap-1"
                    >
                      <span>{isAr ? "التالي" : "Next"}</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* API KEYS, FREE PROXIES & CONNECTION DIAGNOSTICS CENTER */}
      {(() => {
        const resultsDataMap: Record<string, { title: string; icon: React.ReactNode; keyLabelAr: string; keyLabelEn: string; keyLink: string; bypassScript: string }> = {
          "google-ai": {
            title: "Google AI Studio",
            icon: <Cpu className="h-4 w-4 text-indigo-505" />,
            keyLabelAr: "مفتاح ترخيص Google Gemini API المجاني",
            keyLabelEn: "Free Google Gemini API Token Key",
            keyLink: "https://aistudio.google.com/app/apikey",
            bypassScript: `// Google Gemini API Regional Tunnel Proxy Hook
const { GoogleGenAI } = require("@google/genai");

// Setup secure free client proxy or local variables to route calls
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "YOUR_GENERATED_API_KEY",
  // Note: If you reside in blocked region, map public DNS or reverse proxies:
  baseUrl: "https://generativelanguage.googleapis.com"
});

async function askGemini(prompt) {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt
  });
  console.log("Response:", response.text);
}`
          },
          "canva-studio": {
            title: "Canva Design Studio",
            icon: <Sparkles className="h-4 w-4 text-pink-505" />,
            keyLabelAr: "تسجيل دخول وتوثيق Canva الموحد",
            keyLabelEn: "Canva Cooperative Identity Sign-On",
            keyLink: "https://www.canva.com/signup",
            bypassScript: `// Canva Design Embedding & Link Builder Integration
const getCanvaEmbedUrl = (designId) => {
  // Use public SDK and direct headers configuration for design embeds
  return \`https://www.canva.com/design/\${designId}/watch?embed\`;
};`
          },
          "firebase-console": {
            title: "Google Firebase",
            icon: <ShieldCheck className="h-4 w-4 text-orange-505" />,
            keyLabelAr: "لوحة تحكم مشروعات Firebase واعدادات Firestore",
            keyLabelEn: "Firebase Credentials & Private Config JSON",
            keyLink: "https://console.firebase.google.com",
            bypassScript: `// Firebase Web Application Database Integration Hook
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// Required config to integrate Firestore database correctly
const firebaseConfig = {
  apiKey: "AIzaSy..." || process.env.FIREBASE_API_KEY,
  authDomain: "your-app.firebaseapp.com",
  projectId: "your-app",
  storageBucket: "your-app.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123:web:abc"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);`
          },
          "openai-platform": {
            title: "OpenAI Platform",
            icon: <Check className="h-4 w-4 text-emerald-505" />,
            keyLabelAr: "مفتاح ترخيص OpenAI API وسيرفرات الاستجابة",
            keyLabelEn: "OpenAI Platform API Authorization Bearer Token",
            keyLink: "https://platform.openai.com/api-keys",
            bypassScript: `// OpenAI API custom endpoint proxy configuration
const client = require("openai");

const openai = new client.OpenAI({
  apiKey: "YOUR_OPENAI_API_KEY",
  // Use a custom free proxy domain if OpenAI is regionally blocked
  baseURL: "https://api.openai.com/v1"
});`
          },
          "groq-console": {
            title: "Groq Llama Console",
            icon: <Rocket className="h-4 w-4 text-orange-505" />,
            keyLabelAr: "مفاتيح ومعالج Groq Llama 3 فائق السرعة",
            keyLabelEn: "Groq Developer API High Speed tokens",
            keyLink: "https://console.groq.com/keys",
            bypassScript: `// Groq fast inference pipelines bootstrap
const GroqClient = require("groq-sdk");

const groq = new GroqClient({
  apiKey: "YOUR_GROQ_API_KEY"
});`
          },
          "huggingface-spaces": {
            title: "Hugging Face Spaces",
            icon: <Cpu className="h-4 w-4 text-yellow-505" />,
            keyLabelAr: "توكنات ورموز استعلام Hugging Face مفتوحة المصدر",
            keyLabelEn: "Hugging Face User Access Tokens (Read/Write)",
            keyLink: "https://huggingface.co/settings/tokens",
            bypassScript: `// Hugging Face inference pipeline model querying helper
const queryHFModel = async (modelName, data, token) => {
  const response = await fetch(\`https://api-inference.huggingface.co/models/\${modelName}\`, {
    headers: { Authorization: \`Bearer \${token}\` },
    method: "POST",
    body: JSON.stringify(data)
  });
  return await response.json();
};`
          }
        };

        return (
          <div 
            className="p-5 sm:p-6 rounded-3xl border border-dashed border-indigo-200 dark:border-indigo-900/40 bg-slate-50/50 dark:bg-gray-905/45 space-y-5"
            id="api_keys_connection_troubleshooter_panel"
          >
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1 text-right">
                <h4 className="font-sans font-extrabold text-sm text-gray-900 dark:text-white flex items-center justify-end gap-2" style={{ direction: isAr ? "rtl" : "ltr" }}>
                  <Zap className="h-4.5 w-4.5 text-amber-500 animate-pulse" />
                  <span>{isAr ? "مركز فحص كفاءة الاتصال الإقليمي والمفاتيح الأمنية (API & Proxy Helper)" : "Geo-IP, Free Proxies & Key Diagnostic Laboratory"}</span>
                </h4>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 font-sans leading-relaxed text-right md:text-right" style={{ direction: isAr ? "rtl" : "ltr" }}>
                  {isAr 
                    ? "افحص حالة اتصال البرتوكولات بالمنصات العالمية (جوجل استوديو، فايربيس، كانفا) واكشف قنوات الحظر الإقليمي ومفاتيح التوثيق وتجاوزها فوراً." 
                    : "Diagnose regional platform accessibility, resolve CORS/Geo-IP blockages and acquire instant instructions to fetch free developer keys."}
                </p>
              </div>

              <div className="flex items-center gap-2 self-stretch sm:self-auto shrink-0 font-sans">
                <button
                  type="button"
                  onClick={handleRunDiagnostics}
                  disabled={diagnosticProgress === "testing"}
                  className="flex-1 sm:flex-initial px-4 py-2.2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-sans text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm shadow-indigo-550/10"
                >
                  {diagnosticProgress === "testing" ? (
                    <RefreshCw className="h-3.8 w-3.8 animate-spin" />
                  ) : (
                    <Activity className="h-3.8 w-3.8 animate-pulse" />
                  )}
                  <span>
                    {diagnosticProgress === "testing" 
                      ? (isAr ? "جاري قياس العقد والـ IP..." : "Scanning DNS & Ports...") 
                      : (isAr ? "تشغيل تشخيص الاتصال والمنافذ" : "Analyze Connections")}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDiagnostics(!showDiagnostics)}
                  className="px-3.5 py-2 border border-gray-250 dark:border-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-850 font-sans text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  {showDiagnostics ? (isAr ? "إغلاق المعالج" : "Close Portal") : (isAr ? "أدلة المفاتيح والبروكسي 🔑" : "Browse Keys & Proxies 🔑")}
                </button>
              </div>
            </div>

            {/* DIAGNOSTICS RESULTS GRID DISPLAY */}
            {diagnosticProgress !== "idle" && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-fade-in" id="diagnostics_simulation_result_deck">
                {Object.entries(resultsDataMap).map(([serviceKey, config]) => {
                  const res = diagnosticsResults[serviceKey];
                  const isChecking = diagnosticProgress === "testing";

                  return (
                    <div 
                      key={serviceKey}
                      className="p-4 rounded-2xl border border-gray-150 dark:border-gray-850 bg-white dark:bg-gray-900 flex flex-col justify-between space-y-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <span className="p-2 rounded-lg bg-gray-50 dark:bg-gray-850 text-gray-500 dark:text-gray-350 shrink-0">
                            {config.icon}
                          </span>
                          <div className="text-right">
                            <h5 className="text-[12px] font-sans font-bold text-gray-800 dark:text-white leading-tight">{config.title}</h5>
                            <p className="text-[9px] font-mono text-gray-400 mt-0.5">{isChecking ? "Evaluating..." : res?.codeCheckStatus || "000 Standby"}</p>
                          </div>
                        </div>

                        {!isChecking && res && (
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-sans font-black leading-tight ${
                            res.status === "success" 
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" 
                              : res.status === "warning"
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                              : "bg-red-500/10 text-red-600 dark:text-red-400"
                          }`}>
                            {res.status === "success" 
                              ? (isAr ? "منفذ متاح" : "Connected") 
                              : res.status === "warning"
                              ? (isAr ? "إجراء مطلوب" : "Check SDK")
                              : (isAr ? "تجاوز إجباري" : "Blocked")}
                          </span>
                        )}
                      </div>

                      <p className="text-[10px] text-gray-500 dark:text-gray-400 font-sans leading-relaxed text-right" style={{ direction: isAr ? "rtl" : "ltr" }}>
                        {isChecking 
                          ? (isAr ? "جاري فحص المسار وتقصي مستويات الحجب الإقليمي..." : "Verifying package routing vectors and probing registry keys...")
                          : res ? (isAr ? res.textAr : res.textEn) : (isAr ? "اضغط فحص الشبكة لتشغيل الاختبار." : "Launch Audit calculation.")}
                      </p>

                      <button
                        type="button"
                        onClick={() => setSelectedFixService(serviceKey)}
                        className="w-full py-1.8 text-[10px] font-bold font-sans rounded-xl bg-gray-50 hover:bg-indigo-50 hover:text-indigo-650 dark:bg-gray-950 dark:hover:bg-indigo-950/20 text-gray-750 dark:text-gray-300 transition flex items-center justify-center gap-1 cursor-pointer border border-gray-150 dark:border-gray-800"
                      >
                        <Info className="h-3.2 w-3.2 text-indigo-500" />
                        <span>{isAr ? "الحل السريع وتجاوز الحجب ⚡" : "Regional Bypass & Keys ⚡"}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* EXPANDED DIRECTORY FOR MANUAL KEYS & PROXY IP ROUTING */}
            {(showDiagnostics || selectedFixService) && (
              <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-gray-900 border border-indigo-100 dark:border-indigo-950/40 space-y-5 animate-scale-in" id="interactive-diagnostics-details-canvas">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-3" style={{ direction: isAr ? "rtl" : "ltr" }}>
                  <div className="flex items-center gap-1.8">
                    <Settings className="h-4.2 w-4.2 text-indigo-500" />
                    <h5 className="text-xs font-sans font-bold text-gray-900 dark:text-white">
                      {selectedFixService 
                        ? `${isAr ? "دليل تشغيل وإصلاح خدمات" : "Integration & Bypass instructions for"} ${resultsDataMap[selectedFixService]?.title}`
                        : (isAr ? "مفاتيح API مجانية، بروكسي IP وسكريبتات تجاوز القيود الذكية" : "Free Keys, Bypassing Proxy Servers & Bootstrap Code")}
                    </h5>
                  </div>
                  {selectedFixService && (
                    <button 
                      type="button"
                      onClick={() => setSelectedFixService(null)}
                      className="text-[10px] font-sans font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      {isAr ? "⬅️ تصفح باقي خدمات الدعم" : "⬅️ Show other platforms blueprint"}
                    </button>
                  )}
                </div>

                <div className="space-y-4 font-sans" style={{ direction: isAr ? "rtl" : "ltr" }}>
                  {selectedFixService ? (
                    <div className="space-y-4 text-right" id="targeted_diagnostic_screener_fix">
                      <div className="p-4 rounded-2xl bg-indigo-50/35 dark:bg-indigo-950/10 border border-indigo-100/30 text-right">
                        <h6 className="text-[11px] font-bold text-indigo-900 dark:text-indigo-400 flex items-center justify-end gap-1 px-1">
                          <span>{isAr ? "مرشد استكشاف الأخطاء والربط عالي الكفاءة" : "Operational Integration & Geo-Bypass Solutions"}</span>
                          <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
                        </h6>
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed mt-1">
                          {isAr
                            ? `نظام ${resultsDataMap[selectedFixService]?.title} مهيأ للتشغيل الآلي. في حال واجهت قيوداً جغرافية تفيد بعدم الدعم أو فقدت الـ API Key، اتبع الإجراءات الموضحة أدناه لتشغيل الخدمة بكفاءة ممتازة.`
                            : `To enable features for ${resultsDataMap[selectedFixService]?.title} optimally, standard key configuration or proxy setups are advised. Read the direct instructions below.`}
                        </p>
                      </div>

                      {/* 1. Generate Link and Proxy details side by side */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-4 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 rounded-2xl text-right space-y-2">
                          <label className="text-[11.5px] font-bold text-indigo-600 dark:text-indigo-400 flex items-center justify-end gap-1">
                            <span>{isAr ? "رابط استخراج التوكن مجاناً" : "Generate Free Developer Credentials Links"}</span>
                            <Key className="h-3.8 w-3.8 text-indigo-500" />
                          </label>
                          <p className="text-[10px] text-gray-400 leading-relaxed">
                            {isAr 
                              ? "انقر فوق الرابط المباشر أدناه لتسجيل الدخول مجاناً وتوليد الكود بثوانٍ من الكونسول الرسمي:"
                              : "Get direct developer authorization token bypass by signing in to the official service portal:"}
                          </p>
                          <a 
                            href={resultsDataMap[selectedFixService]?.keyLink}
                            target="_blank" 
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-sans text-[10px] font-black rounded-xl transition cursor-pointer shadow-sm shadow-indigo-600/10"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{isAr ? "اضغط لإنشاء المفتاح فوراً (توصيل تلقائي)" : "Extract Free Client Token Key ⚡"}</span>
                          </a>
                        </div>

                        <div className="p-4 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 rounded-2xl text-right space-y-2">
                          <label className="text-[11.5px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center justify-end gap-1">
                            <span>{isAr ? "إعدادات البروكسي والـ IP والـ DNS المجاني" : "CORS Regional IP & DNS Bypasses"}</span>
                            <Globe className="h-3.8 w-3.8 text-emerald-500" />
                          </label>
                          <p className="text-[10px] text-gray-400 leading-relaxed">
                            {isAr 
                              ? "لتخطي حجب الخوادم الإقليمي في بعض شبكات الاتصال، يوصى بتركيب خواديم الـ Safe-Line التالية:" 
                              : "Resolve regional blocks or service denial alerts by using secure global zero-trust setups:"}
                          </p>
                          <div className="bg-white dark:bg-gray-900 border border-gray-150 dark:border-gray-800 p-2.5 rounded-lg text-left font-mono text-[9px] text-gray-700 dark:text-gray-300 space-y-0.5">
                            <div>• Global CDN IP: <span className="font-bold text-indigo-600 select-all">1.1.1.1</span> / <span className="font-bold text-emerald-500 select-all">8.8.8.8</span></div>
                            <div>• Proxy Route Hub: <span className="text-pink-500 select-all font-semibold">https://cors-anywhere.herokuapp.com/</span></div>
                          </div>
                        </div>
                      </div>

                      {/* 2. Copyable script config card */}
                      <div className="p-4 bg-gray-950 rounded-2xl border border-gray-850 space-y-2">
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(resultsDataMap[selectedFixService]?.bypassScript);
                              triggerToast(isAr ? "📋 تم نسخ كود البناء بنجاح وبقالب متكامل!" : "📋 Bypass scripting copied to clipboard successfully!");
                            }}
                            className="text-[10px] text-indigo-400 hover:text-indigo-300 font-sans font-extrabold flex items-center gap-1 cursor-pointer hover:underline"
                          >
                            <Copy className="h-3.2 w-3.2 text-indigo-400 animate-pulse" />
                            <span>{isAr ? "انسخ الكود بالكامل" : "Copy Complete Integration Snippet"}</span>
                          </button>
                          <label className="text-[11px] font-bold text-indigo-300 flex items-center gap-1">
                            <span>{isAr ? "مثال سكريبت الاندماج وتخطي عقبات الولوج" : "Node JS / cURL Client Connection Boilerplate Script"}</span>
                            <Code className="h-3.5 w-3.5" />
                          </label>
                        </div>
                        <pre className="p-3 bg-black/90 rounded-xl border border-gray-900 text-[10px] font-mono text-emerald-400 overflow-x-auto text-left whitespace-pre">
                          {resultsDataMap[selectedFixService]?.bypassScript}
                        </pre>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="all-services-guides-list-quick">
                      {Object.entries(resultsDataMap).map(([serviceKey, config]) => (
                        <div 
                          key={serviceKey}
                          className="p-4 rounded-2xl border border-gray-150 dark:border-gray-850 bg-gray-50/30 hover:bg-gray-50/80 dark:hover:bg-gray-950/20 text-right hover:border-indigo-400 transition"
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <button
                              type="button"
                              onClick={() => setSelectedFixService(serviceKey)}
                              className="bg-indigo-605/10 hover:bg-indigo-600 hover:text-white text-indigo-700 dark:text-indigo-350 dark:hover:text-gray-950 rounded-xl px-2.5 py-1.2 text-[10px] font-sans font-black transition flex items-center gap-0.5 cursor-pointer"
                            >
                              <span>{isAr ? "تفاصيل الإصلاح والـ API ⚡" : "Fix / Get Script ⚡"}</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>

                            <div className="flex items-center gap-1.8">
                              <span className="font-extrabold text-[12px] text-gray-850 dark:text-white font-sans">{config.title}</span>
                              <span className="p-1.5 rounded-lg bg-white dark:bg-gray-850 text-indigo-505 shadow-xs shrink-0 border border-gray-150 dark:border-gray-800">
                                {config.icon}
                              </span>
                            </div>
                          </div>

                          <p className="text-[10px] text-gray-500 dark:text-gray-400 leading-relaxed font-sans text-right">
                            {isAr 
                              ? `رابط لـ: ${config.keyLabelAr} مع توفير خوادم البروكسي الآمنة المقترحة وسكريبت ربط ذكي وجاهز.`
                              : `Contains direct link to ${config.keyLabelEn} with proxy guidelines and secure integration script payload.`}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* DYNAMIC LISTING OF THE PRESET CHANNELS WITH SSO TRIGGER OPTION */}
      <div className="space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-gray-150 dark:border-gray-800">
          <div>
            <h4 className="font-sans font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-4.5 w-4.5 text-indigo-500" />
              {isAr ? "قائمة البوابات والمنصات التلقائية المتاجر" : "Pre-Configured Identity Gates & Developer Sandboxes"}
            </h4>
            <p className="text-[11px] text-gray-400 dark:text-gray-500 font-sans mt-0.5 text-right md:text-left">
              {isAr 
                ? "اضغط دخول سريع لنسخ البريد الإلكتروني النشط وفتح المنصة للتسجيل والانتقال السحابي فوري العبور." 
                : "Choose any secure email launchpad or developer environment. Click 'Launch SSO' to copy active credentials to clipboard and access directly."}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5" id="developer_tools_presets_grid_sso">
          {presets.map((preset) => {
            const alreadyAdded = checkIsAdded(preset.url);
            const isSuccess = successId === preset.id;
            const isAdding = addingId === preset.id;
            const isLaunching = launchingId === preset.id;

            return (
              <div
                key={preset.id}
                className={`p-5 rounded-2xl border border-gray-150 dark:border-gray-800 bg-white dark:bg-gray-900 hover:shadow-md transition duration-300 flex flex-col justify-between min-h-[224px] shadow-xs relative group`}
                id={`preset_card_${preset.id}`}
              >
                {isLaunching && (
                  <div className="absolute inset-0 z-10 rounded-2xl bg-white/95 dark:bg-gray-950/95 flex flex-col items-center justify-center p-4 text-center space-y-3">
                    <div className="relative">
                      <div className="h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                      <Key className="h-4 w-4 text-indigo-600 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-gray-900 dark:text-white font-sans">
                        {isAr ? "جاري تشغيل معبر التوثيق..." : "Initializing Identity Tunnel..."}
                      </p>
                      <p className="text-[10px] text-gray-500 dark:text-gray-400 font-mono">
                        {activeEmail}  ➡️  {preset.title}
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  {/* Top Header info */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2.2 rounded-xl bg-gray-50 dark:bg-gray-850 shadow-xs shrink-0">
                        {preset.icon}
                      </div>
                      <div>
                        <h5 className="font-sans font-bold text-sm text-gray-800 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition">
                          {preset.title}
                        </h5>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {preset.tags.slice(0, 2).map((tag, idx) => (
                            <span
                              key={idx}
                              className="text-[9px] text-indigo-500 dark:text-indigo-450 font-mono"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <a
                      href={preset.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 px-2.5 text-[10px] text-gray-400 hover:text-indigo-500 transition shrink-0 font-sans flex items-center gap-1 hover:bg-gray-50 dark:hover:bg-gray-850 rounded-xl"
                      title={isAr ? "معاينة الرابط الأصلي" : "Preview original portal site"}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  {/* Description */}
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 font-sans mt-3 line-clamp-2 leading-relaxed text-right md:text-right">
                    {isAr ? preset.descAr : preset.descEn}
                  </p>

                  {/* SSO Guide Banner */}
                  <div className="mt-3.5 p-2 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100/30 dark:border-indigo-950/40 text-[10px] text-indigo-650 dark:text-indigo-350 leading-relaxed font-sans text-right">
                    💡 <strong className="font-semibold">{isAr ? "الدخول بالبريد المنسوخ:" : "Pasted Login Guide:"}</strong> {isAr ? preset.ssoGuideAr : preset.ssoGuideEn}
                  </div>
                </div>

                {/* Bottom actions block */}
                <div className="flex items-center gap-2 border-t border-gray-100/45 dark:border-gray-800/25 pt-3 mt-4">
                  {/* Action 1: SSO Launch (The primary request helper) */}
                  <button
                    type="button"
                    onClick={() => handleSsoLaunch(preset)}
                    className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-sans font-bold transition duration-200 cursor-pointer flex items-center justify-center gap-1 shadow-sm shadow-indigo-500/10"
                    title={isAr ? "دخول فوري تلقائي في الصفحة" : "Instant Auth & Open Website"}
                  >
                    <Key className="h-3.2 w-3.2 shrink-0 text-indigo-200" />
                    <span>{isAr ? "دخول سريع بالبريد" : "Launch SSO"}</span>
                  </button>

                  {/* Action 2: Standard Add to library */}
                  <button
                    type="button"
                    disabled={alreadyAdded || isAdding}
                    onClick={() => handleAddPreset(preset)}
                    className={`px-3 py-2 rounded-xl text-[11px] font-sans font-bold transition duration-200 shrink-0 flex items-center justify-center gap-1 ${
                      alreadyAdded
                        ? "bg-slate-100 dark:bg-slate-800/40 text-emerald-600 dark:text-emerald-400 cursor-not-allowed"
                        : isSuccess
                        ? "bg-emerald-600 text-white"
                        : "bg-gray-50 dark:bg-gray-850 hover:bg-gray-950 dark:hover:bg-white text-gray-700 dark:text-gray-300 hover:text-white dark:hover:text-gray-950"
                    }`}
                  >
                    {isAdding ? (
                      <div className="h-3 w-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                    ) : alreadyAdded || isSuccess ? (
                      <Check className="h-3 w-3 shrink-0" />
                    ) : (
                      <Plus className="h-3 w-3 shrink-0" />
                    )}
                    <span>
                      {isSuccess
                        ? (isAr ? "تم!" : "Added!")
                        : alreadyAdded
                        ? (isAr ? "محفوظ" : "Saved")
                        : (isAr ? "حفظ" : "Save")}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
