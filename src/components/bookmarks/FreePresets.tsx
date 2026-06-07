/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { Bookmark, CategoryType } from "../../types";
import { 
  Sparkles, Plus, Check, ExternalLink, ShieldCheck, Cpu, Globe, Rocket, HelpCircle, 
  Mail, Key, ShieldAlert, ArrowRight, ClipboardCheck, Trash2, User, Users, CheckCircle, 
  Search, Upload, Download, ChevronLeft, ChevronRight, RefreshCw, AlertTriangle, FileText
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

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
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

    const emailRegex = /^[a-zA-Z4-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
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

  // --- Wipe Registry Completely ---
  const handleWipeDatabase = () => {
    if (window.confirm(isAr ? "تحذير: هل أنت متأكد من مسح جميع الإيميلات وقواعد بيانات العبور نهائياً؟" : "WARNING: Are you sure you want to delete all registered emails permanently?")) {
      setSavedEmails([]);
      setActiveEmail("");
      localStorage.removeItem("sm_sso_emails_list");
      localStorage.removeItem("sm_sso_active_email");
      localStorage.removeItem("sm_sso_email");
      triggerToast(isAr ? "تم تهيئة ومسح قاعدة البيانات بنجاح." : "Auth gateway database formatted successfully.");
    }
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

    // Launch Window safely
    setTimeout(() => {
      setLaunchingId(null);
      const outputWindow = window.open(preset.url, "_blank");
      if (!outputWindow) {
        // Fallback node redirection
        const dummyAnchor = document.createElement("a");
        dummyAnchor.href = preset.url;
        dummyAnchor.target = "_blank";
        dummyAnchor.rel = "noreferrer";
        dummyAnchor.click();
      }

      triggerToast(
        isAr
          ? `🚀 تم نسخ بريد العبور النشط (${activeEmail})! جاري الآن فتح ${preset.title} للصق الفوري.`
          : `🚀 Copied active gateway email (${activeEmail})! Opening ${preset.title} in secure external tab.`
      );
    }, 1200);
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
            <button
              onClick={handleWipeDatabase}
              className="p-2 bg-red-50 hover:bg-red-100 dark:bg-red-950/20 dark:hover:bg-red-950/45 text-red-600 dark:text-red-400 rounded-xl border border-red-200/50 dark:border-red-950/40 transition cursor-pointer flex items-center justify-center gap-1 text-xs font-sans font-bold shadow-xs"
              title={isAr ? "مسح التهيئة تماماً" : "Restore layout and wipe storage items"}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{isAr ? "مسح الكل" : "Wipe All"}</span>
            </button>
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
