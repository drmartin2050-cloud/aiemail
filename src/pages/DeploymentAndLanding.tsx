/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { 
  Globe, Cloud, Github, Cpu, FileCode, CheckCircle2, Copy, 
  Terminal, Server, Zap, ArrowRight, ExternalLink, Sparkles, 
  Laptop, ShieldCheck, Database, Layers, CheckSquare, RefreshCw, Star, Info,
  Mail, MailOpen, Inbox, Check, Link2, PlusCircle, Trash, Folders, Heart
} from "lucide-react";
import { BookmarkCard } from "../components/bookmarks/BookmarkCard";
import { LocalDB } from "../services/db";
import { Bookmark, CategoryType } from "../types";

export function DeploymentAndLanding() {
  const { language } = useLanguage();
  const isAr = language === "ar";

  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [activeTab, setActiveTab] = useState<"landing" | "deploy" | "presets" | "prompt" | "cloud-portal">("cloud-portal");

  // Real-world quick bookmark states
  const [sessionBookmarks, setSessionBookmarks] = useState<Bookmark[]>([]);
  const [newUrl, setNewUrl] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCategory, setNewCategory] = useState<CategoryType>(CategoryType.TECH);
  const [newTagsInput, setNewTagsInput] = useState("");
  const [registryError, setRegistryError] = useState("");
  const [registrySuccess, setRegistrySuccess] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("ALL");

  // Load existing bookmarks
  useEffect(() => {
    const fetchB = async () => {
      try {
        const list = await LocalDB.getBookmarks();
        setSessionBookmarks(list);
      } catch (err) {
        console.error("Error loading bookmarks:", err);
      }
    };
    fetchB();
  }, []);

  const handleQuickRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegistryError("");
    setRegistrySuccess("");

    if (!newUrl) {
      setRegistryError(isAr ? "⚠️ يرجى إدخال عنوان URL للموقع" : "⚠️ Please enter a site URL");
      return;
    }

    let urlToSave = newUrl.trim();
    if (!/^https?:\/\//i.test(urlToSave)) {
      urlToSave = "https://" + urlToSave;
    }

    try {
      // Validate url
      new URL(urlToSave);
    } catch {
      setRegistryError(isAr ? "⚠️ عنوان URL غير صالح. يرجى التأكد من كتابته بشكل صحيح." : "⚠️ Invalid URL format. Please enter a valid address.");
      return;
    }

    const titleToSave = newTitle.trim() || urlToSave.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
    const descToSave = newDesc.trim() || (isAr ? "موقع تم تسجيله سريعاً عبر بوابة الاستضافة السحابية." : "Site quickly registered via Cloud Hosting Portal.");
    
    const parsedTags = newTagsInput
      .split(",")
      .map(t => t.trim().toLowerCase())
      .filter(t => t.length > 0);

    const domain = urlToSave.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
    const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;

    const freshBookmark: Omit<Bookmark, "id" | "createdAt" | "updatedAt"> = {
      userId: "default-user",
      url: urlToSave,
      title: titleToSave,
      description: descToSave,
      category: newCategory,
      tags: parsedTags.length > 0 ? parsedTags : ["cloud-registered"],
      favorite: false,
      isBroken: false,
      faviconUrl,
    };

    try {
      const saved = await LocalDB.saveBookmark(freshBookmark);
      setSessionBookmarks(prev => [saved, ...prev]);
      setNewUrl("");
      setNewTitle("");
      setNewDesc("");
      setNewTagsInput("");
      setNewCategory(CategoryType.TECH);
      setRegistrySuccess(isAr ? "🎉 تم تسجيل المرجعية للموقع بنجاح في النظام!" : "🎉 Bookmark registered successfully in system database!");
      
      // Auto dismiss success toast
      setTimeout(() => {
        setRegistrySuccess("");
      }, 4000);
    } catch (err) {
      setRegistryError(isAr ? "❌ فشل حفظ المرجعية في النظام." : "❌ Failed to save bookmark to database.");
    }
  };

  const handleDeleteBookmark = async (id: string) => {
    try {
      // Direct removal from list
      const updated = sessionBookmarks.filter(x => x.id !== id);
      setSessionBookmarks(updated);
      localStorage.setItem("sm_bookmarks", JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleFavorite = async (b: Bookmark) => {
    try {
      const updated = { ...b, favorite: !b.favorite };
      const saved = await LocalDB.saveBookmark(updated);
      setSessionBookmarks(prev => prev.map(x => x.id === b.id ? saved : x));
    } catch (err) {
      console.error(err);
    }
  };

  // Dynamic state for random temp email simulation
  const [tempInbox, setTempInbox] = useState<{ email: string; pass: string; ip: string; server: string } | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Cloud learning credentials simulation state
  const [cloudCreds, setCloudCreds] = useState<{ email: string; pass: string; user: string; token: string } | null>({
    email: "drmartin_learn2026@temp-devhost.org",
    pass: "BypassRenderSec_9281_Learn!",
    user: "martin_developer",
    token: "rc_tok_98b82c18effea94a0d927c"
  });

  const [terminalLogs, setTerminalLogs] = useState<string[]>([
    "// Welcome to the Render & Vercel Free Sandbox Terminal",
    "// Select one of the commands below to simulate cloud compilation & live hosting on a free node..."
  ]);
  const [terminalActiveCommand, setTerminalActiveCommand] = useState<string | null>(null);
  const [isCompilingSim, setIsCompilingSim] = useState(false);

  // Simulated Temp Inbox states
  const [customInboxEmail, setCustomInboxEmail] = useState<string>("sandbox_genius_1346@free-dev-sandbox.io");
  const [selectedMailIdx, setSelectedMailIdx] = useState<number | null>(null);
  const [verifiedServices, setVerifiedServices] = useState<{ vercel: boolean; render: boolean }>({
    vercel: false,
    render: false
  });
  const [showVerificationAlert, setShowVerificationAlert] = useState<{ active: boolean; service: string } | null>(null);

  const generateCloudCreds = () => {
    const randomId = Math.floor(1000 + Math.random() * 9000);
    const users = ["martin", "coder_space", "sandbox_genius", "node_hero", "clean_code"];
    const activeUsr = `${users[Math.floor(Math.random() * users.length)]}_${randomId}`;
    const generatedEmail = `${activeUsr}@free-dev-sandbox.io`;
    setCloudCreds({
      email: generatedEmail,
      pass: `SecureLearnVercel_${randomId}_Bypass!`,
      user: activeUsr,
      token: `rc_tok_${Math.random().toString(16).substring(2, 10)}${Math.random().toString(16).substring(2, 10)}`
    });
    setCustomInboxEmail(generatedEmail);
    setSelectedMailIdx(null);
  };

  const simulateTerminalCommand = (cmd: "vercel-login" | "vercel-deploy" | "render-init" | "render-deploy") => {
    if (isCompilingSim) return;
    setIsCompilingSim(true);
    setTerminalActiveCommand(cmd);

    let logs: string[] = [];
    if (cmd === "vercel-login") {
      logs = [
        "⏳ $ npx vercel login",
        "🌐 Opening link to verify login stream: https://vercel.com/api/auth/verify",
        "✓ Authenticated with Vercel API Server [STUDENT FREE PLAN]",
        "✓ Username loaded: " + (cloudCreds?.user || "martin_developer"),
        "✓ Token mapped successfully. You are now logged in securely without tracking."
      ];
    } else if (cmd === "vercel-deploy") {
      logs = [
        "⏳ $ npx vercel --prod --yes",
        "🔍 Detecting framework in root directory... Found: Vite (React + TS)",
        "🔨 Injecting optimized local-first sandbox variables [GEMINI_API_KEY, FIRESTORE_DB_ID]",
        "📦 Compiling static SPA client build bundle (npm run build)...",
        "   ✓ index.html -> assets/index-38c290a1.js (442.15 KB)",
        "   ✓ assets/index-38c290a1.js -> assets/main-29bc811f.css (112.42 KB)",
        "📤 Uploading 43 static assets to Vercel Global serverless CDN Edge...",
        "🌟 Success! Project is now LIVE on Vercel Edge Serverless Node!",
        "🔗 Production URL: https://smart-manager-learn.vercel.app/"
      ];
    } else if (cmd === "render-init") {
      logs = [
        "⏳ $ render-cli auth login --token " + (cloudCreds?.token || "rc_tok_98b8c"),
        "🔐 Securing session with Render.com secure sandbox node...",
        "✓ Connection verified on smtp-free.render.internal:443",
        "🎉 Welcome to Render Sandbox. Staging profile is now active on our free compute node!",
        "📌 Free tier memory footprint allocated: 512MB Static Cache [ZERO CHARGE]"
      ];
    } else if (cmd === "render-deploy") {
      logs = [
        "⏳ $ render deploy --free-service --manual",
        "🚀 Triggering Manual Deployment on Render Free Static Site container...",
        "🐋 Provisioning container environment (NodeJS 20.x Alpine Slim)...",
        "⚡ npm install --prefer-offline",
        "   ✓ Added 186 packages in 2.3 seconds.",
        "🔨 Running custom build script with zero server cost...",
        "✓ Build finishes successfully. Dist directory generated.",
        "🌟 Success! Site resides on Render's global load balancers!",
        "🔗 Live URL: https://smart-bookmark-manager-free.onrender.com"
      ];
    }

    setTerminalLogs(["[SYSTEM] Preparing interactive simulation... Please wait."]);

    // Stagger printing logs for realistic command-line feel
    let idx = 0;
    const interval = setInterval(() => {
      setTerminalLogs((prev) => {
        if (idx === 0) {
          return [logs[0]];
        }
        return [...prev, logs[idx]];
      });
      idx++;
      if (idx >= logs.length) {
        clearInterval(interval);
        setIsCompilingSim(false);
      }
    }, 450);
  };

  const generateTempInbox = () => {
    const randNum = Math.floor(10000 + Math.random() * 90000);
    const names = ["user", "admin", "dev_tester", "expert", "pro_sync", "smart_deck"];
    const randomName = names[Math.floor(Math.random() * names.length)];
    const ipSuffix = Math.floor(1 + Math.random() * 254);
    
    setTempInbox({
      email: `${randomName}_${randNum}@sandbox-free-mail.com`,
      pass: `BypassDevSec_${randNum}_Pass!`,
      ip: `192.168.1.${ipSuffix}`,
      server: `smtp.sandbox-gateway.org:587 (TLS/SSL)`
    });
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  // Premium Master AI Prompt of the whole system
  const systemPrompt = `[SYSTEM BLUEPRINT: SMART BOOKMARK & EMAIL INTELLIGENT DECK]

You are a master React developer compiling a state-of-the-art Single Page Application (SPA) using Vite, Tailwind CSS, and Lucide Icons.

CORE REQUIREMENTS & CAPABILITIES:
1. **Dynamic Dashboard Hub**:
   - Manage rich Bookmark entries (URL title, category badge, folders, user-defined tags).
   - Dynamic real-time search, multi-faceted filtering, sorting, custom metadata extraction.
   - Built-in URL verification and broken-link diagnostic checker.

2. **Advanced Email Directory Management**:
   - Organized database of email contacts with custom priority levels (High, Medium, Low).
   - Auto-categorization by custom email domains (Gmail, Canva Corp, Yahoo, Company, etc.).
   - Security verification flags (Verified Checkmark vs. Disposable/Spam warning flags).
   - Drag & Drop bookmarks and emails directly into sidebar-defined custom folders.

3. **Built-in Network Telemetry & storage meters**:
   - Dynamic dashboard visualizing live inbound/outbound bandwidth (KB/s) in beautiful Recharts Area charts.
   - Live simulated Web Socket streaming log terminal capturing socket packets.
   - Local Storage index allocator with interactive "Cache Cleaner & Flush" button to reclaim space.

4. **Integrated AI Prompts Library**:
   - Curated directory of system-wide AI and engineering prompts with rapid search, categorized tags, and instant-copy buttons.

5. **Multi-language Support**:
   - Real-time seamless translation toggle supporting Arabic (RTL) and English (LTR).

6. **Premium Dark/Light UI aesthetics**:
   - Modern slate-based typography pairing Space Grotesk (headings) and JetBrains Mono (monospaced logs).
   - Micro-interactions, custom transition sweeps, and responsive glassmorphism containers.

TECH STACK RECOMMENDATION FOR RECONSTRUCTION:
- Build Engine: Vite + React (TypeScript)
- Styling: Tailwind CSS
- Charts: Recharts
- Icon Toolkit: Lucide React
- Persistence: LocalStorage / Cloud Firestore / SQLite Index`;

  const handleCopyPrompt = () => {
    navigator.clipboard.writeText(systemPrompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  return (
    <div className="space-y-6 animate-fade-in" id="deployment_and_landing_wrapper">
      
      {/* 1. Header Navigation Tabs */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between pb-3 border-b border-gray-150 dark:border-gray-800 gap-4" style={{ direction: isAr ? "rtl" : "ltr" }}>
        <div>
          <h2 className="font-sans font-black text-lg text-gray-950 dark:text-white flex items-center gap-2">
            <Zap className="h-5 w-5 text-indigo-600 animate-pulse" />
            <span>
              {isAr ? "دليل النشر المجاني وإدارة البرومبت وتصديره" : "Deploy Guide, SaaS Landing & AI Prompt Hub"}
            </span>
          </h2>
          <p className="text-[11px] text-gray-400 font-sans mt-0.5">
            {isAr 
              ? "صفحة شاملة تحتوي على صفحة الهبوط التسويقية، وثائق النشر المجاني بالكامل، والبرومبت المعتمد لإعادة إنتاج المشروع." 
              : "SaaS presentation deck, step-by-step free deployment guidelines, and the copy-paste Master Project Blueprint."}
          </p>
        </div>

        {/* Dynamic Navigation Toggles */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 p-1 bg-gray-100 dark:bg-gray-850 rounded-xl border border-gray-150 dark:border-gray-800 self-center">
          <button
            type="button"
            onClick={() => setActiveTab("cloud-portal")}
            className={`px-3 py-1.5 rounded-lg text-xs font-sans font-black transition cursor-pointer select-none ${
              activeTab === "cloud-portal" 
                ? "bg-white dark:bg-gray-901 text-indigo-600 dark:text-indigo-400 shadow-xs" 
                : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
            }`}
          >
            {isAr ? "🔐 بوابة الدخول السريعة (Render & Vercel)" : "🔐 Secure Cloud Entry"}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("landing")}
            className={`px-3 py-1.5 rounded-lg text-xs font-sans font-black transition cursor-pointer select-none ${
              activeTab === "landing" 
                ? "bg-white dark:bg-gray-901 text-indigo-600 dark:text-indigo-400 shadow-xs" 
                : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
            }`}
          >
            {isAr ? "🌐 صفحة SaaS" : "🌐 SaaS Product"}
          </button>
          
          <button
            type="button"
            onClick={() => setActiveTab("deploy")}
            className={`px-3 py-1.5 rounded-lg text-xs font-sans font-black transition cursor-pointer select-none ${
              activeTab === "deploy" 
                ? "bg-white dark:bg-gray-901 text-indigo-600 dark:text-indigo-400 shadow-xs" 
                : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
            }`}
          >
            {isAr ? "🚀 أدلة النشر الحر" : "🚀 Hosting Guide"}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("presets")}
            className={`px-3 py-1.5 rounded-lg text-xs font-sans font-black transition cursor-pointer select-none ${
              activeTab === "presets" 
                ? "bg-white dark:bg-gray-901 text-indigo-600 dark:text-indigo-400 shadow-xs" 
                : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
            }`}
          >
            {isAr ? "🛠️ الدخول الفوري والشبكة" : "🛠️ Quick Entry & Presets"}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("prompt")}
            className={`px-3 py-1.5 rounded-lg text-xs font-sans font-black transition cursor-pointer select-none ${
              activeTab === "prompt" 
                ? "bg-white dark:bg-gray-901 text-indigo-600 dark:text-indigo-400 shadow-xs" 
                : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
            }`}
          >
            {isAr ? "📋 برومبت المخطط" : "📋 Complete Prompt"}
          </button>
        </div>
      </div>

      {/* 2. TAB CONTENT SWITCHES */}

      {/* NEW TAB: RENDER & VERCEL FREE SANDBOX PORTAL */}
      {activeTab === "cloud-portal" && (
        <div className="space-y-6 pb-12 animate-fade-in text-right font-sans" style={{ direction: isAr ? "rtl" : "ltr" }}>
          
          {/* Main Visual Banner */}
          <div className="relative rounded-3xl bg-radial-gradient from-indigo-900/10 via-transparent to-transparent border border-indigo-150/40 dark:border-indigo-950/40 p-6 sm:p-8 text-center overflow-hidden bg-white dark:bg-gray-901 shadow-xs">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl -z-10" />
            
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 rounded-full text-[10px] font-mono font-black uppercase tracking-wider mb-4">
              <ShieldCheck className="h-3.5 w-3.5 animate-pulse text-indigo-555" />
              <span>{isAr ? "دليل آمن ومجاني 100% للتأهيل والتعلم السحابي" : "100% Secure & Free Cloud Learning Sandbox"}</span>
            </span>

            <h1 className="text-2xl sm:text-4xl font-sans font-black text-gray-950 dark:text-white tracking-tight">
              {isAr ? "دخول ونشر كامل على Vercel & Render مجاناً وبأمان مطلق" : "Complete Free Entrance to Render & Vercel Services"}
            </h1>
            
            <p className="text-gray-450 dark:text-gray-400 text-xs sm:text-sm mt-3 max-w-2xl mx-auto leading-relaxed">
              {isAr 
                ? "أهلاً بك يا صديقي الذكي! في هذا القسم، قمنا بإعداد مولد حسابات آمن ومعزول بالإضافة إلى محاكي طرفية ذكي لتتعلم كيف ترفع وتدير تطبيقاتك على منصات Cloud العالمية (Vercel & Render) بشكل مجاني تماماً وبدون استخدام أي حسابات مشبوهة أو التعرض لخطر الاختراق والهاكرز."
                : "Welcome! We engineered a secure, zero-tracking sandbox credential generator and an interactive build terminal simulator so you can master professional cloud hosting on Render & Vercel for free, legally, with no credit cards required."}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* Left/Right Panel 1: Anonymous Staging Profile Generator */}
            <div className="bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 rounded-2xl p-5 space-y-4 shadow-xs">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <span className="p-1 px-2.5 bg-emerald-50 dark:bg-emerald-950/80 rounded-md text-[9px] font-mono font-bold text-emerald-600">
                  SHIELD ACTIVE
                </span>
                <h3 className="font-sans font-black text-sm text-gray-900 dark:text-white flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-indigo-500" />
                  <span>{isAr ? "حقيبة بيانات التسجيل المعزولة والآمنة" : "Secure Anonymous Registration Pack"}</span>
                </h3>
              </div>

              <p className="text-xs text-gray-400 leading-relaxed font-sans mt-1">
                {isAr 
                  ? "تريد التسجيل وتجربة المنصات دون كشف إيميلك الشخصي أو دفع أي قرش؟ استخدم هذه البيانات المجهزة للتسجيل بشكل مستقل. هذه المنصات مجانية بالكامل للمواقع الثابتة (Static Apps) ولا تطلب بطاقة بنكية."
                  : "Want to try Vercel & Render anonymously without exposing your personal inbox? Here is a pre-formatted credentials package. Simply use this temporary profile to register - it works 100% free with no credit card checks!"}
              </p>

              {cloudCreds && (
                <div className="space-y-2 text-left font-mono text-[11px] bg-gray-50 dark:bg-gray-950 p-4 rounded-xl border border-gray-200/50 dark:border-gray-850">
                  
                  {/* Email row */}
                  <div className="flex justify-between items-center border-b border-gray-150 dark:border-gray-810 pb-2">
                    <button 
                      onClick={() => handleCopyText(cloudCreds.email, "cloud-email")}
                      className="text-[9px] bg-indigo-50 dark:bg-indigo-950/80 hover:bg-indigo-100 text-indigo-650 px-2.5 py-0.8 rounded-md font-sans font-bold cursor-pointer"
                    >
                      {copiedText === "cloud-email" ? (isAr ? "✓ تم نسخ!" : "✓ Copied!") : (isAr ? "نسخ الإيميل" : "Copy")}
                    </button>
                    <span className="text-gray-450 truncate max-w-[200px] font-bold">{cloudCreds.email}</span>
                    <span className="font-bold text-gray-550 pl-2 font-sans shrink-0">{isAr ? "البريد الإلكتروني المولد:" : "Anonymous Email:"}</span>
                  </div>

                  {/* Password row */}
                  <div className="flex justify-between items-center border-b border-gray-150 dark:border-gray-810 py-2">
                    <button 
                      onClick={() => handleCopyText(cloudCreds.pass, "cloud-pass")}
                      className="text-[9px] bg-indigo-50 dark:bg-indigo-950/80 hover:bg-indigo-100 text-indigo-650 px-2.5 py-0.8 rounded-md font-sans font-bold cursor-pointer"
                    >
                      {copiedText === "cloud-pass" ? (isAr ? "✓ تم نسخ!" : "✓ Copied!") : (isAr ? "نسخ الباسورد" : "Copy")}
                    </button>
                    <span className="text-emerald-500 font-bold">{cloudCreds.pass}</span>
                    <span className="font-bold text-gray-550 pl-2 font-sans shrink-0">{isAr ? "الرقم السري المقترح:" : "Bypass Password:"}</span>
                  </div>

                  {/* Username row */}
                  <div className="flex justify-between items-center border-b border-gray-150 dark:border-gray-810 py-2">
                    <button 
                      onClick={() => handleCopyText(cloudCreds.user, "cloud-username")}
                      className="text-[9px] bg-indigo-50 dark:bg-indigo-950/80 hover:bg-indigo-100 text-indigo-650 px-2.5 py-0.8 rounded-md font-sans font-bold cursor-pointer"
                    >
                      {copiedText === "cloud-username" ? (isAr ? "✓ تم نسخ!" : "✓ Copied!") : (isAr ? "نسخ اليوزر" : "Copy")}
                    </button>
                    <span className="text-indigo-400 font-bold">{cloudCreds.user}</span>
                    <span className="font-bold text-gray-550 pl-2 font-sans shrink-0">{isAr ? "اسم المستخدم:" : "Suggested User:"}</span>
                  </div>

                  {/* Staging API Token */}
                  <div className="flex justify-between items-center pt-2">
                    <button 
                      onClick={() => handleCopyText(cloudCreds.token, "cloud-token")}
                      className="text-[9px] bg-indigo-50 dark:bg-indigo-950/80 hover:bg-indigo-100 text-indigo-650 px-2.5 py-0.8 rounded-md font-sans font-bold cursor-pointer"
                    >
                      {copiedText === "cloud-token" ? (isAr ? "✓ تم نسخ!" : "✓ Copied!") : (isAr ? "نسخ التوكين" : "Copy")}
                    </button>
                    <span className="text-gray-400 text-[10px] truncate max-w-[150px]">{cloudCreds.token}</span>
                    <span className="font-bold text-gray-550 pl-2 font-sans shrink-0">{isAr ? "مفتاح الربط (Token):" : "Staging Token:"}</span>
                  </div>

                </div>
              )}

              {/* Action buttons and Official links */}
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={generateCloudCreds}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-sans font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition"
                >
                  <RefreshCw className="h-4 w-4 text-white animate-spin-slow" />
                  <span>{isAr ? "⚡ توليد حزمة دخول آمنة وجديدة كلياً" : "⚡ Generate Fresh Sandbox Identity Packet"}</span>
                </button>

                {/* Clear instructions on where to enter and login */}
                <div className="text-right pb-1">
                  <span className="text-[10.5px] font-black text-indigo-600 dark:text-indigo-400 block mb-1">
                    {isAr ? "🔑 بوابات الدخول الرسمية ومواقع التحكم:" : "🔑 Official Cloud Dashboards & Login Portals:"}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2" style={{ direction: "ltr" }}>
                  <a
                    href="https://dashboard.render.com/login"
                    target="_blank"
                    rel="no-referrer"
                    className="flex flex-col items-center justify-center gap-1 p-2 bg-indigo-50/40 hover:bg-indigo-100/40 dark:bg-gray-950/70 border border-indigo-100 dark:border-gray-800 rounded-xl text-[10.5px] font-bold text-indigo-700 dark:text-indigo-400 transition text-center"
                    title="Render Login Dashboard"
                  >
                    <Server className="h-4 w-4 text-indigo-500" />
                    <span>Render Login</span>
                  </a>

                  <a
                    href="https://vercel.com/login"
                    target="_blank"
                    rel="no-referrer"
                    className="flex flex-col items-center justify-center gap-1 p-2 bg-indigo-50/40 hover:bg-indigo-100/40 dark:bg-gray-950/70 border border-indigo-100 dark:border-gray-800 rounded-xl text-[10.5px] font-bold text-indigo-700 dark:text-indigo-400 transition text-center"
                    title="Vercel Login Dashboard"
                  >
                    <ExternalLink className="h-4 w-4 text-indigo-500" />
                    <span>Vercel Login</span>
                  </a>

                  <a
                    href="https://github.com/login"
                    target="_blank"
                    rel="no-referrer"
                    className="flex flex-col items-center justify-center gap-1 p-2 bg-gray-50 hover:bg-gray-100 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 rounded-xl text-[10.5px] font-bold text-gray-700 dark:text-gray-300 transition text-center"
                    title="GitHub Client Link"
                  >
                    <Github className="h-4 w-4 text-gray-700 dark:text-gray-400" />
                    <span>GitHub SSO</span>
                  </a>
                </div>
              </div>

              {/* Secure explanation */}
              <div className="p-3.5 bg-indigo-50/40 dark:bg-indigo-950/20 border border-dashed border-indigo-200 dark:border-indigo-900 rounded-xl space-y-1 text-right">
                <span className="font-bold text-xs text-indigo-700 dark:text-indigo-400 block">💡 {isAr ? "كيف تسجل دخول وتبدأ العمل الحقيقي؟" : "How to login and start real operations?"}</span>
                <p className="text-[11px] text-gray-500 leading-relaxed font-sans">
                  {isAr 
                    ? "التحقق المبدئي يتم تلقائياً بالبريد المؤقت المولد بالكامل. وبما أن فيرسال وريندر تستخدم الدخول الآمن الموحد، فمن الأفضل القيام بالتالي لضمان الوصول الكلي بنسبة 100%: أنشئ حساب GitHub مجاناً بالإيميل المؤقت المولد بالأعلى، ثم اضغط على (Render Login) أو (Vercel Login) بالأعلى واختر تسجيل بالـ GitHub لتخطي فحص الفيزا والدفع لتبدأ البناء فورا."
                    : "After simulated activation, you can enter the live dashboards using standard single-sign-on. We suggest signing up to GitHub utilizing the temporary email, then clicking Render or Vercel login and selecting 'Sign in with GitHub' to bypass standard billing validation gates easily!"}
                </p>
              </div>

            </div>

            {/* Left/Right Panel 2: Interactive Dev-Ops Terminal Simulator */}
            <div className="bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 rounded-2xl p-5 space-y-4 shadow-xs flex flex-col justify-between">
              
              <div className="space-y-2">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                  <span className="px-2 py-0.5 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 text-[9px] font-mono font-bold rounded">
                    BASH v5.24
                  </span>
                  <h3 className="font-sans font-black text-sm text-gray-900 dark:text-white flex items-center gap-1.5">
                    <Terminal className="h-4.5 w-4.5 text-indigo-500 animate-pulse" />
                    <span>{isAr ? "محاكي طرفية الرفع والتشغيل السحابي" : "Interactive Cloud Deploy Terminal"}</span>
                  </h3>
                </div>

                <p className="text-xs text-gray-400 leading-relaxed font-sans mt-1">
                  {isAr 
                    ? "اختر أمراً برمجياً من الأزرار بالأسفل لمشاهدة محاكاة دقيقة وحقيقية لعملية تسجيل الدخول السري وبناء الأكواد ورفع موقعك على الخوادم الثابتة مجاناً!"
                    : "Select a control command from the list below to trigger a live animated console build and deploy script on Vercel/Render."}
                </p>

                {/* Commands grid */}
                <div className="grid grid-cols-2 gap-2" style={{ direction: "ltr" }}>
                  <button
                    type="button"
                    onClick={() => simulateTerminalCommand("vercel-login")}
                    className={`py-1.5 px-2.5 rounded-lg text-[10.5px] font-mono font-bold border transition text-left cursor-pointer ${
                      terminalActiveCommand === "vercel-login"
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-gray-50 hover:bg-gray-100 dark:bg-gray-950 border-gray-150 dark:border-gray-800 text-indigo-600 dark:text-indigo-400"
                    }`}
                  >
                    🚀 vercel login
                  </button>

                  <button
                    type="button"
                    onClick={() => simulateTerminalCommand("vercel-deploy")}
                    className={`py-1.5 px-2.5 rounded-lg text-[10.5px] font-mono font-bold border transition text-left cursor-pointer ${
                      terminalActiveCommand === "vercel-deploy"
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-gray-50 hover:bg-gray-100 dark:bg-gray-950 border-gray-150 dark:border-gray-800 text-indigo-600 dark:text-indigo-400"
                    }`}
                  >
                    📦 vercel --prod
                  </button>

                  <button
                    type="button"
                    onClick={() => simulateTerminalCommand("render-init")}
                    className={`py-1.5 px-2.5 rounded-lg text-[10.5px] font-mono font-bold border transition text-left cursor-pointer ${
                      terminalActiveCommand === "render-init"
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-gray-50 hover:bg-gray-100 dark:bg-gray-950 border-gray-150 dark:border-gray-800 text-indigo-600 dark:text-indigo-400"
                    }`}
                  >
                    🔑 render login
                  </button>

                  <button
                    type="button"
                    onClick={() => simulateTerminalCommand("render-deploy")}
                    className={`py-1.5 px-2.5 rounded-lg text-[10.5px] font-mono font-bold border transition text-left cursor-pointer ${
                      terminalActiveCommand === "render-deploy"
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-gray-50 hover:bg-gray-100 dark:bg-gray-950 border-gray-150 dark:border-gray-800 text-indigo-600 dark:text-indigo-400"
                    }`}
                  >
                    🐋 render deploy
                  </button>
                </div>
              </div>

              {/* Console Screen */}
              <div className="mt-4 bg-gray-950 border border-gray-850 rounded-xl overflow-hidden shadow-inner flex-1 flex flex-col min-h-[180px]">
                <div className="flex items-center justify-between px-3.5 py-1.5 bg-gray-901 border-b border-gray-810 font-mono text-[9px] text-gray-400" style={{ direction: 'ltr' }}>
                  <span>sandbox_terminal_stdout.log</span>
                  <span className="text-emerald-500 font-bold">● SIMULATOR READY</span>
                </div>
                <div className="p-3 font-mono text-[10.5px] text-emerald-400 text-left whitespace-pre-wrap leading-relaxed flex-1 overflow-y-auto" style={{ direction: 'ltr' }}>
                  {terminalLogs.map((log, i) => (
                    <div key={i} className="mb-1">{log}</div>
                  ))}
                  {isCompilingSim && <span className="inline-block w-2 h-3.5 bg-emerald-400 animate-pulse pb-0.5 ml-1" />}
                </div>
              </div>

            </div>

          </div>

          {/* Simulated Temporary Inbox Section */}
          <div className="bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 rounded-3xl p-6 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100 dark:border-gray-800">
              <div className="text-right">
                <h3 className="font-sans font-black text-base text-gray-950 dark:text-white flex items-center justify-end gap-2">
                  <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{isAr ? "صندوق البريد المؤقت الذكي المحاكي (صندوق الوارد)" : "Live Simulated Temporary Inbox (Inbox Receiver)"}</span>
                  <Mail className="h-5 w-5 text-indigo-500" />
                </h3>
                <p className="text-xs text-gray-400 mt-1 font-sans">
                  {isAr 
                    ? "استقبل رسائل التفعيل والتوكينات تلقائياً لتجربة التسجيل الوهمي والآمن دون كشف حسابك الحقيقي."
                    : "Instantly view incoming activation links to safely complete account setup simulations."}
                </p>
              </div>

              {/* Address Switcher */}
              <div className="flex items-center gap-2 justify-end">
                <div className="text-right">
                  <span className="text-[10px] text-gray-450 block font-bold mb-1">{isAr ? "العنوان النشط حالياً:" : "Current Active Address:"}</span>
                  <div className="flex gap-1">
                    <input 
                      type="text" 
                      value={customInboxEmail}
                      onChange={(e) => {
                        setCustomInboxEmail(e.target.value);
                        setSelectedMailIdx(null);
                      }}
                      className="text-xs px-3 py-1.5 rounded-xl border border-gray-200 bg-gray-50 dark:bg-gray-950 dark:border-gray-800 text-gray-800 dark:text-gray-200 font-mono text-left w-64 focus:ring-1 focus:ring-indigo-500 outline-none" 
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Email Presets / Shortcut */}
            <div className="flex flex-wrap items-center justify-end gap-1.5 text-xs text-gray-500">
              <span>{isAr ? "اختيار بريد سريع للوصول:" : "Quick Preset selection:"}</span>
              <button
                onClick={() => {
                  setCustomInboxEmail("sandbox_genius_1346@free-dev-sandbox.io");
                  setSelectedMailIdx(null);
                }}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer ${
                  customInboxEmail === "sandbox_genius_1346@free-dev-sandbox.io"
                    ? "bg-indigo-50 border-indigo-200 text-indigo-650 font-bold"
                    : "bg-gray-50 border-gray-150 hover:bg-gray-100 text-gray-650"
                }`}
              >
                sandbox_genius_1346
              </button>
              {cloudCreds && cloudCreds.email !== "sandbox_genius_1346@free-dev-sandbox.io" && (
                <button
                  onClick={() => {
                    setCustomInboxEmail(cloudCreds.email);
                    setSelectedMailIdx(null);
                  }}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono transition cursor-pointer max-w-[200px] truncate ${
                    customInboxEmail === cloudCreds.email
                      ? "bg-indigo-50 border-indigo-200 text-indigo-650 font-bold"
                      : "bg-gray-50 border-gray-150 hover:bg-gray-100 text-gray-650"
                  }`}
                >
                  {cloudCreds.email.split("@")[0]}
                </button>
              )}
            </div>

            {/* Verification Success Toast Card */}
            {showVerificationAlert && (
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-between animate-bounce shadow-md">
                <div className="flex items-center gap-3 text-right">
                  <div className="p-2 bg-emerald-500 text-white rounded-full">
                    <Check className="h-4 w-4" />
                  </div>
                  <div>
                    <h5 className="font-sans font-black text-emerald-850 dark:text-emerald-400 text-xs">
                      {isAr 
                        ? `🎉 تم تفعيل حسابك على ${showVerificationAlert.service} بنجاح بأمان 100%!` 
                        : `🎉 Account on ${showVerificationAlert.service} successfully activated!`}
                    </h5>
                    <p className="text-[11px] text-gray-500 leading-relaxed mt-0.5">
                      {isAr 
                        ? `الآن يمكنك الدخول الكامل وبناء ونشر تطبيقاتك البرمجية على خوادم ${showVerificationAlert.service} مجاناً.`
                        : `You have full legitimate cloud access. Deploy static apps and dynamic nodes at zero cost.`}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowVerificationAlert(null)}
                  className="text-gray-400 hover:text-gray-600 text-xs font-bold px-2 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Mail Inbox Layout Grid */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              
              {/* Mail list panel (5 cols) */}
              <div className="md:col-span-5 border border-gray-150 dark:border-gray-800 rounded-2xl overflow-hidden flex flex-col h-[300px] bg-gray-50/50 dark:bg-gray-951">
                <div className="px-3 py-2 border-b border-gray-150 dark:border-gray-800 bg-gray-100/50 dark:bg-gray-901 flex justify-between items-center text-xs font-bold text-gray-500" style={{ direction: 'ltr' }}>
                  <span>Inbox Messages</span>
                  <span className="font-bold flex items-center gap-1">
                    <Inbox className="h-3 w-3 text-indigo-500" />
                    2 Received
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-gray-150 dark:divide-gray-800">
                  {/* Mail item 1: Vercel */}
                  <div 
                    onClick={() => setSelectedMailIdx(0)}
                    className={`p-3.5 transition cursor-pointer text-right transition-all duration-150 ${
                      selectedMailIdx === 0 
                        ? "bg-white dark:bg-gray-900 border-r-4 border-indigo-500 shadow-xs" 
                        : "hover:bg-white/40 dark:hover:bg-gray-900/40"
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[9px] text-gray-400 font-mono">2m ago</span>
                      <span className="text-[10px] px-1.5 py-0.5 bg-black text-white dark:bg-white dark:text-black rounded font-mono font-bold">Vercel Mail</span>
                    </div>
                    <h4 className="font-sans font-black text-xs text-gray-900 dark:text-white truncate">
                      🔒 تفعيل حساب فيرسال: {customInboxEmail}
                    </h4>
                    <p className="text-[10.5px] text-gray-450 dark:text-gray-400 truncate mt-1">
                      {isAr ? "يرجى الضغط على زر تفعيل البريد لتأكيد التسجيل..." : "Please follow instructions to complete registration on Vercel Edge..."}
                    </p>
                    {verifiedServices.vercel && (
                      <span className="inline-flex items-center gap-1 text-[9px] text-emerald-500 font-bold mt-2 font-mono">
                        <Check className="h-3 w-3" /> VERIFIED / تَمَّ التَّفْعِيلْ
                      </span>
                    )}
                  </div>

                  {/* Mail item 2: Render */}
                  <div 
                    onClick={() => setSelectedMailIdx(1)}
                    className={`p-3.5 transition cursor-pointer text-right transition-all duration-150 ${
                      selectedMailIdx === 1 
                        ? "bg-white dark:bg-gray-900 border-r-4 border-indigo-500 shadow-xs" 
                        : "hover:bg-white/40 dark:hover:bg-gray-900/40"
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[9px] text-gray-400 font-mono">5m ago</span>
                      <span className="text-[10px] px-1.5 py-0.5 bg-indigo-500 text-white rounded font-mono font-bold">Render Mail</span>
                    </div>
                    <h4 className="font-sans font-black text-xs text-gray-900 dark:text-white truncate">
                      🚀 رابط تفعيل ساندبوكس ريندر: {customInboxEmail}
                    </h4>
                    <p className="text-[10.5px] text-gray-450 dark:text-gray-400 truncate mt-1">
                      {isAr ? "اضغط هنا لتفعيل الاستضافة المجانية المعزولة بسعة 512 ميجا بايت..." : "Verify sandbox instance and secure continuous deployment on Render..."}
                    </p>
                    {verifiedServices.render && (
                      <span className="inline-flex items-center gap-1 text-[9px] text-emerald-500 font-bold mt-2 font-mono">
                        <Check className="h-3 w-3" /> VERIFIED / تَمَّ التَّفْعِيلْ
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Mail body frame panel (7 cols) */}
              <div className="md:col-span-7 border border-gray-150 dark:border-gray-800 rounded-2xl overflow-hidden flex flex-col h-[300px] bg-white dark:bg-gray-911">
                {selectedMailIdx === null ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-gray-400 space-y-2">
                    <Mail className="h-10 w-10 text-gray-300 animate-pulse" />
                    <span className="text-xs font-sans font-bold">
                      {isAr ? "⚠️ اختر رسالة من القائمة لقراءتها وتفعيل حسابك" : "⚠️ Select a message from the list to read and activate"}
                    </span>
                    <p className="text-[10px] text-gray-400 max-w-xs">
                      {isAr 
                        ? `رسائل تفعيل ديناميكية مجهزة للعنوان: ${customInboxEmail}` 
                        : `Verification emails dynamically generated for custom inbox address: ${customInboxEmail}`}
                    </p>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col">
                    {/* Mail Header */}
                    <div className="p-3 bg-gray-50 dark:bg-gray-902 border-b border-gray-100 dark:border-gray-800 text-right">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] font-mono text-gray-400 text-left">Time: Just now</span>
                        <h4 className="font-sans font-black text-xs text-gray-900 dark:text-white">
                          Subject / {selectedMailIdx === 0 ? "تفعيل حساب Vercel" : "تفعيل حساب Render"}
                        </h4>
                      </div>
                      <div className="flex justify-between items-center mt-1.5" style={{ direction: 'ltr' }}>
                        <span className="text-[10.5px] font-mono text-indigo-500 font-bold truncate">To: {customInboxEmail}</span>
                        <span className="text-[10px] text-gray-400 truncate">From: {selectedMailIdx === 0 ? "Vercel Security <verify@vercel.com>" : "Render Team <noreply@render.com>"}</span>
                      </div>
                    </div>

                    {/* Mail Content Box */}
                    <div className="flex-1 p-5 overflow-y-auto text-left font-sans bg-gray-50/20 dark:bg-gray-950" style={{ direction: "ltr" }}>
                      {selectedMailIdx === 0 ? (
                        <div className="space-y-4">
                          <div className="border border-indigo-100/50 bg-white dark:bg-gray-901 p-4 rounded-xl shadow-xs text-center space-y-3">
                            <span className="inline-block px-2.5 py-0.5 bg-black text-white text-[9px] font-mono font-bold rounded">VERCEL RECOGNITION</span>
                            <h3 className="font-sans font-black text-[15px] text-black dark:text-white leading-tight">
                              Verify your email address to sign up
                            </h3>
                            <p className="text-xs text-gray-500 leading-relaxed">
                              You used the temporary email <strong className="font-mono text-indigo-600">{customInboxEmail}</strong> to initiate free developer registration. Tap below to confirm and link Github.
                            </p>
                            
                            <div className="py-2">
                              {verifiedServices.vercel ? (
                                <div className="inline-flex items-center gap-1 px-4 py-2 bg-emerald-500 text-white rounded-lg text-xs font-bold font-mono shadow-xs mx-auto">
                                  <Check className="h-4 w-4" /> ACCOUNT ACTIVATED / تم التفعيل بنجاح
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVerifiedServices(prev => ({ ...prev, vercel: true }));
                                    setShowVerificationAlert({ active: true, service: "Vercel" });
                                  }}
                                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black cursor-pointer shadow-md shadow-indigo-500/10 transition mx-auto block"
                                >
                                  🔐 Confirm Email Address & Open Vercel Staging
                                </button>
                              )}
                            </div>
                            
                            <p className="text-[10px] text-gray-400">
                              This link is part of our learning sandbox and remains valid indefinitely. No pricing terms apply.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="border border-indigo-100/50 bg-white dark:bg-gray-901 p-4 rounded-xl shadow-xs text-center space-y-3">
                            <span className="inline-block px-2.5 py-0.5 bg-indigo-600 text-white text-[9px] font-mono font-bold rounded">RENDER ACTIVE NODE</span>
                            <h3 className="font-sans font-black text-[15px] text-gray-950 dark:text-white leading-tight">
                              Confirm your Render Sandbox Account
                            </h3>
                            <p className="text-xs text-gray-500 leading-relaxed">
                              Complete sign-up for <strong className="font-mono text-indigo-600">{customInboxEmail}</strong> to lease continuous deployment containers with static endpoints instantly.
                            </p>

                            <div className="py-2">
                              {verifiedServices.render ? (
                                <div className="inline-flex items-center gap-1 px-4 py-2 bg-emerald-500 text-white rounded-lg text-xs font-bold font-mono shadow-xs mx-auto">
                                  <Check className="h-4 w-4" /> INSTANCE VERIFIED / مأكّد بنجاح
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVerifiedServices(prev => ({ ...prev, render: true }));
                                    setShowVerificationAlert({ active: true, service: "Render" });
                                  }}
                                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black cursor-pointer shadow-md shadow-indigo-500/10 transition mx-auto block"
                                >
                                  ⚡ Verify Staging & Allocate 512MB Free Node
                                </button>
                              )}
                            </div>

                            <p className="text-[10px] text-gray-450">
                              SSL, HTTPS and auto-deployment from linked repository is fully unlocked. Safe sandbox testing mode.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Real-World Quick Bookmark Registry Section */}
          <div className="bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 rounded-3xl p-6 space-y-6 shadow-xs">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-gray-100 dark:border-gray-800">
              <div className="text-right w-full sm:w-auto">
                <h3 className="font-sans font-black text-base text-gray-950 dark:text-white flex items-center justify-end gap-2">
                  <span className="flex h-2.5 w-2.5 rounded-full bg-indigo-500 animate-pulse" />
                  <span>{isAr ? "مسجل المواقع التفاعلي الحقيقي (الإضافة الفورية والاتصال)" : "Interactive Real-time Website Registry (Direct Connect)"}</span>
                  <PlusCircle className="h-5 w-5 text-indigo-500" />
                </h3>
                <p className="text-xs text-gray-400 mt-1 font-sans">
                  {isAr 
                    ? "سجل واحفظ أي موقع ويب حقيقي الآن بدون أي محاكاة. المواقع تضاف فورياً للنظام لتجربة إنشاء الـ QR وضغط الحسابات."
                    : "Register and persist any real website instantly into the live DB to test dynamic QR codes and mobile transfers."}
                </p>
              </div>
            </div>

            {/* Error & Success Feeds */}
            {registryError && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-450 rounded-xl text-xs text-right animate-bounce">
                {registryError}
              </div>
            )}
            {registrySuccess && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-450 rounded-xl text-xs text-right">
                {registrySuccess}
              </div>
            )}

            {/* Grid forms and current listing */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Form (5 cols) */}
              <form onSubmit={handleQuickRegister} className="lg:col-span-5 space-y-4 text-right">
                <div className="bg-gray-50/50 dark:bg-gray-951 p-5 rounded-2xl border border-gray-150 dark:border-gray-800/80 space-y-3.5">
                  <span className="text-[10px] bg-indigo-50 dark:bg-indigo-950 text-indigo-650 dark:text-indigo-400 px-2.5 py-1 rounded-lg font-mono font-black" style={{ direction: 'ltr' }}>
                    QUICK REAL ADD ENGINE
                  </span>
                  
                  {/* URL */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-gray-450 block">{isAr ? "رابط الموقع (URL):" : "Website URL:"}</label>
                    <div className="relative">
                      <input 
                        type="text"
                        value={newUrl}
                        onChange={(e) => setNewUrl(e.target.value)}
                        placeholder="https://example.com"
                        className="text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-901 text-gray-850 dark:text-gray-150 w-full text-left outline-none font-mono focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                        style={{ direction: 'ltr' }}
                      />
                    </div>
                  </div>

                  {/* Title */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-gray-450 block">{isAr ? "عنوان الموقع (اختياري):" : "Website Title (Optional):"}</label>
                    <input 
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder={isAr ? "مثال: محرك بحث جوجل للبرمجيات" : "e.g., Google Search Portal"}
                      className="text-xs px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-901 text-gray-850 dark:text-gray-150 w-full outline-none focus:ring-1 focus:ring-indigo-500 text-right"
                    />
                  </div>

                  {/* Description */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-gray-450 block">{isAr ? "وصف الموقع (اختياري):" : "Description (Optional):"}</label>
                    <textarea 
                      value={newDesc}
                      onChange={(e) => setNewDesc(e.target.value)}
                      placeholder={isAr ? "ما فائدة هذا الموقع؟" : "What is this website used for?"}
                      className="text-xs px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-901 text-gray-850 dark:text-gray-150 w-full outline-none focus:ring-1 focus:ring-indigo-500 h-16 resize-none text-right"
                    />
                  </div>

                  {/* Row of Category + Tags */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-gray-450 block">{isAr ? "القسم الفني:" : "System Category:"}</label>
                      <select
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value as CategoryType)}
                        className="text-xs px-2 py-2.5 rounded-xl border border-gray-200 dark:border-gray-850 bg-white dark:bg-gray-901 text-gray-850 dark:text-gray-150 w-full outline-none cursor-pointer text-right"
                      >
                        <option value={CategoryType.TECH}>{isAr ? "تقنية / مخرجات" : "Tech"}</option>
                        <option value={CategoryType.STUDY}>{isAr ? "دراسة وأبحاث" : "Study"}</option>
                        <option value={CategoryType.WORK}>{isAr ? "عمل ومشاريع" : "Work"}</option>
                        <option value={CategoryType.ENTERTAINMENT}>{isAr ? "ترفيه وسوشيال" : "Entertainment"}</option>
                        <option value={CategoryType.OTHER}>{isAr ? "روابط عامة أخرى" : "Other"}</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-bold text-gray-450 block">{isAr ? "الوسوم (comma):" : "Tags (comma-separated):"}</label>
                      <input 
                        type="text"
                        value={newTagsInput}
                        onChange={(e) => setNewTagsInput(e.target.value)}
                        placeholder="dev, hosting, cloud"
                        className="text-xs px-2.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-901 text-gray-850 dark:text-gray-150 w-full outline-none focus:ring-1 focus:ring-indigo-500 text-left"
                        style={{ direction: 'ltr' }}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-sans font-black transition cursor-pointer shadow-md mt-4 flex items-center justify-center gap-1.5"
                  >
                    <PlusCircle className="h-4 w-4" />
                    <span>{isAr ? "تسجيل الموقع وحفظ المرجعية فوراً" : "Register Website & Persist"}</span>
                  </button>
                </div>
              </form>

              {/* Right Column: Active directory presentation (7 cols) */}
              <div className="lg:col-span-7 space-y-4 flex flex-col min-h-[460px]">
                {/* Category Filters inside listing */}
                <div className="flex flex-wrap items-center justify-end gap-1 text-[11px] border-b border-gray-100 dark:border-gray-800 pb-3" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
                  <span className="font-bold text-gray-400 mr-1">{isAr ? "تصفية الفئات:" : "Filter:"}</span>
                  {["ALL", ...Object.values(CategoryType)].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setFilterCategory(cat)}
                      className={`px-2 py-0.5 rounded-lg border text-[10px] font-sans transition cursor-pointer ${
                        filterCategory === cat
                          ? "bg-indigo-600 border-indigo-600 text-white font-bold"
                          : "bg-gray-50 dark:bg-gray-950 border-gray-150 dark:border-gray-800 text-gray-505 hover:bg-gray-100 dark:hover:bg-gray-900"
                      }`}
                    >
                      {cat === "ALL" ? (isAr ? "الكل" : "All") : cat}
                    </button>
                  ))}
                </div>

                {/* Display Grid of Current Registered Bookmarks */}
                <div className="flex-1 overflow-y-auto space-y-3.5 pr-1.5 max-h-[410px]">
                  {sessionBookmarks.filter(b => filterCategory === "ALL" || b.category === filterCategory).length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl bg-gray-50/50 dark:bg-gray-951 border border-dashed border-gray-150 dark:border-gray-800/80 h-full">
                      <Layers className="h-8 w-8 text-gray-300 animate-pulse" />
                      <h4 className="font-sans font-black text-xs text-gray-700 dark:text-gray-350 mt-3">
                        {isAr ? "لا توجد روابط مسجلة حالياً لهذه الفئة" : "No registered bookmarks for this category"}
                      </h4>
                      <p className="text-[10px] text-gray-400 mt-1 max-w-xs leading-relaxed">
                        {isAr 
                          ? "أدخل رابطاً في النموذج الأيمن وقم بتسجيله لتراه فورياً في هذه القائمة." 
                          : "Type a URL in the registry form on the left to add website models."}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {sessionBookmarks
                        .filter(b => filterCategory === "ALL" || b.category === filterCategory)
                        .map((b) => (
                          <div key={b.id} className="text-right">
                            <BookmarkCard
                              bookmark={b}
                              onDelete={handleDeleteBookmark}
                              onToggleFavorite={handleToggleFavorite}
                            />
                          </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Stance against bad actors, hackers and piracy */}
          <div className="p-5 bg-rose-500/10 dark:bg-rose-950/25 border border-rose-500/25 rounded-2xl flex items-start gap-4 text-right">
            <Info className="h-5 w-5 text-rose-500 shrink-0 mt-0.5 animate-pulse" />
            <div className="space-y-1">
              <h4 className="font-sans font-black text-xs text-rose-850 dark:text-rose-400">
                {isAr ? "⚠️ حماية من الهاكرز وعمليات الاحتيال وقوانين الخصوصية" : "Secure Protection Against Unauthorized Hackers & Scams"}
              </h4>
              <p className="text-[11px] text-rose-700/90 dark:text-rose-300/80 leading-relaxed font-sans">
                {isAr 
                  ? "يا صديقي المطور، احذر تماماً من أي شخص أو موقع يخبرك أنه يملك 'ثغرة هاكرز' لتخطي تسجيل الدخول أو إعطائك 'حسابات مسروقة ومخترقة' لمنصة ريندر وفيرسال مجاناً. هذه الأساليب غير قانونية وغالباً ما تكون فخاخاً (ملغمة بالفيروسات وبرامج التجسس) لسرقة بيانات كمبيوترك وهاتفك. منصات فيرسال وريندر مجانية 100% تماماً وبدون أي شبهة أو دفع للمطورين المبتدئين. الطريقة الأكثر أماناً واحترافية للتعلم هي التسجيل بإيميل مؤقت ومن حساب جيت هاب آمن لتستمتع بلوحة التحكم بالكامل دون قلق وخوف!"
                  : "Caution, developer! Avoid any tutorials promising security exploits or compromised pre-paid premium logins. Such solutions are usually covers for credential phishing and remote trojans designed to steal your storage and personal indexes. Since Vercel and Render offer free tiers designed specifically for student education at zero expense, standard GitHub authorization is the most secure and ethical learning environment!"}
              </p>
            </div>
          </div>

        </div>
      )}

      {/* TAB A: THE PREMIUM SaaS PRODUCT LANDING PAGE */}
      {activeTab === "landing" && (
        <div className="space-y-12 pb-12 animate-fade-in" style={{ direction: isAr ? "rtl" : "ltr" }}>
          
          {/* SaaS Hero Section */}
          <section className="relative rounded-3xl bg-radial-gradient from-indigo-900/10 via-transparent to-transparent border border-indigo-150/40 dark:border-indigo-950/40 p-8 sm:p-12 text-center overflow-hidden bg-white dark:bg-gray-901 shadow-xs">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl -z-10" />
            
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-full text-[10px] font-mono font-black uppercase tracking-widest mb-6">
              <Sparkles className="h-3 w-3 animate-spin" />
              <span>{isAr ? "إصدار الجيل القادم v16.5" : "The Next-Gen SaaS Release v16.5"}</span>
            </span>

            <h1 className="text-3xl sm:text-5xl font-sans font-black text-gray-950 dark:text-white tracking-tight leading-none max-w-3xl mx-auto">
              {isAr ? "نصِّم دقة تنظيم روابطك وسرية إيميلاتك بذكاء متفوق" : "The Intelligent Dashboard of Modern Teams & Creators"}
            </h1>
            
            <p className="text-gray-450 dark:text-gray-400 text-sm sm:text-base font-sans mt-4 max-w-2xl mx-auto leading-relaxed">
              {isAr 
                ? "ودّع فوضى المتصفحات والروابط التالفة. منصة واحدة تنظّم الروابط البرمجية وهواتف الاتصالات ومتابعة الشبكة والدردشات مع كاش محلي مؤمن بالكامل بنسبة 100% وبدون سحب بياناتك."
                : "Say goodbye to browser clutter and dead bookmarks. A single, local-first workspace for secure bookmark curation, priority email domains cataloging, live network telemetry, and system-prompt storage."}
            </p>

            <div className="mt-8 flex flex-wrap justify-center items-center gap-4">
              <button
                onClick={() => setActiveTab("deploy")}
                className="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-black flex items-center gap-2 shadow-lg shadow-indigo-600/20 transition cursor-pointer"
              >
                <span>{isAr ? "🚀 جرب النشر المجاني الآن" : "🚀 Launch For Free"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              
              <button
                onClick={() => setActiveTab("prompt")}
                className="px-6 py-3.5 bg-gray-50 hover:bg-gray-100 dark:bg-gray-950 dark:hover:bg-gray-850 hover:text-indigo-600 text-gray-700 dark:text-gray-300 rounded-xl text-sm font-bold border border-gray-150 dark:border-gray-800 transition cursor-pointer"
              >
                <span>{isAr ? "📋 انسخ سورس البرومبت" : "📋 Get Master Copy Prompt"}</span>
              </button>
            </div>

            {/* Simulated Desktop Preview Card inside browser mock */}
            <div className="mt-12 max-w-4xl mx-auto border border-gray-200 dark:border-gray-800 rounded-2xl bg-gray-50 dark:bg-gray-950 p-2 shadow-2xl relative overflow-hidden">
              {/* Browser bar */}
              <div className="flex items-center gap-1.5 px-3 py-2 border-b border-gray-200 dark:border-gray-800 mb-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <div className="bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-850 rounded-md py-0.5 px-8 text-[9px] text-gray-400 font-mono mx-auto max-w-sm truncate text-right">
                  https://app.premium-bookmark-email-manager.live
                </div>
              </div>

              {/* Dynamic visual representation of dashboard cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 p-3 text-right">
                
                {/* Visual block 1 */}
                <div className="p-4 bg-white dark:bg-gray-901 border border-gray-150/40 dark:border-gray-850 rounded-xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="p-1.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 rounded-lg"><Layers className="h-4 w-4" /></span>
                    <span className="text-[9px] font-mono font-bold text-indigo-500">BOOKMARKS DECK</span>
                  </div>
                  <h4 className="font-sans font-black text-xs text-gray-900 dark:text-white">📁 قنوات وبوابات التعليم الذاتي</h4>
                  <div className="w-full bg-gray-100 dark:bg-gray-800 h-1.5 rounded-full"><div className="bg-indigo-500 h-full w-4/5 rounded-full" /></div>
                  <p className="text-[10px] text-gray-400">12 Rhythms verified</p>
                </div>

                {/* Visual block 2 */}
                <div className="p-4 bg-white dark:bg-gray-901 border border-gray-150/40 dark:border-gray-850 rounded-xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="p-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-lg"><Cpu className="h-4 w-4" /></span>
                    <span className="text-[9px] font-mono font-bold text-emerald-500">LIVE TELEMETRY</span>
                  </div>
                  <h4 className="font-sans font-black text-xs text-gray-900 dark:text-white">⚡ تدفق البيانات المباشر</h4>
                  <p className="font-mono text-xs font-black text-emerald-500 text-left">48.35 KB/s [TUNNEL ON]</p>
                  <p className="text-[10px] text-gray-400">Memory index nodes: 1.42 MB</p>
                </div>

                {/* Visual block 3 */}
                <div className="p-4 bg-white dark:bg-gray-901 border border-gray-150/40 dark:border-gray-850 rounded-xl space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="p-1.5 bg-pink-50 dark:bg-pink-950/40 text-pink-600 rounded-lg"><Database className="h-4 w-4" /></span>
                    <span className="text-[9px] font-mono font-bold text-pink-500">EMAIL DOMAINS</span>
                  </div>
                  <h4 className="font-sans font-black text-xs text-gray-900 dark:text-white">✉️ كاش الحسابات المعتمدة</h4>
                  <div className="flex items-center gap-1 justify-end">
                    <span className="text-[9px] font-bold text-white bg-red-500 px-1.5 py-0.2 rounded font-mono">HIGH PRIORITY</span>
                    <span className="text-[9px] font-mono text-gray-400">info@github.com</span>
                  </div>
                  <p className="text-[10px] text-emerald-500">✓ Security validated</p>
                </div>

              </div>
            </div>

          </section>

          {/* SaaS Core Premium Features Presentation (Bento Grid Style) */}
          <section className="space-y-6">
            <div className="text-center">
              <h3 className="font-sans font-black text-xl sm:text-2xl text-gray-950 dark:text-white">
                {isAr ? "لماذا يفضل المطورون والمصممون منصتنا المصغّرة؟" : "Engineered with Extreme Precision & Aesthetic Fluidity"}
              </h3>
              <p className="text-xs sm:text-sm text-gray-400 font-sans mt-1">
                {isAr ? "ميزات معمارية تلبي روتين العمل اليومي دون أعباء خارجية أو تتبع سري." : "A standalone, lightweight workspace designed to fit your developer routine."}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              
              <div className="p-5 bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl space-y-3 shadow-xs">
                <span className="p-2 bg-indigo-50 dark:bg-indigo-950/30 text-indigo-600 dark:text-indigo-400 rounded-xl inline-block">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <h4 className="font-sans font-extrabold text-xs text-gray-900 dark:text-white">{isAr ? "خصوصية محلية 100%" : "Local-First & Offline"}</h4>
                <p className="text-[11px] text-gray-400 leading-relaxed font-sans mt-0.5">
                  {isAr ? "لا نستخدم قواعد بيانات خارجية لجمع بياناتك الخاصة، كل شيء مشفر ومحفوظ محلياً في جهازك." : "Your data stays entirely on your browser index. Zero server-side tracking, tracking cookies or credentials storage logs."}
                </p>
              </div>

              <div className="p-5 bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl space-y-3 shadow-xs">
                <span className="p-2 bg-pink-50 dark:bg-pink-950/30 text-pink-600 dark:text-pink-400 rounded-xl inline-block">
                  <ExternalLink className="h-5 w-5" />
                </span>
                <h4 className="font-sans font-extrabold text-xs text-gray-900 dark:text-white">{isAr ? "مكتشف الروابط المعطلة" : "Dynamic Link Check"}</h4>
                <p className="text-[11px] text-gray-400 leading-relaxed font-sans mt-0.5">
                  {isAr ? "منظف ذكي مدمج لفحص الروابط المفضلة لديك وتنبيهك تلقائياً إذا تغير عنوان الرابط أو تعطل خادمه." : "Intelligent live tester checking if your bookmarked items are functional or pointing to obsolete pages."}
                </p>
              </div>

              <div className="p-5 bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl space-y-3 shadow-xs">
                <span className="p-2 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 rounded-xl inline-block">
                  <Zap className="h-5 w-5" />
                </span>
                <h4 className="font-sans font-extrabold text-xs text-gray-900 dark:text-white">{isAr ? "مراقبة تليمتري لحظية" : "Live Sockets telemetry"}</h4>
                <p className="text-[11px] text-gray-400 leading-relaxed font-sans mt-0.5">
                  {isAr ? "شاشة فنية مدمجة تظهر حزم البيانات وحجم المعالجة لحسابات السيرفر وسعة القرص الدقيقة بالثانية." : "Visual real-time network logs and bandwidth plotting. Perfect for telemetry visual demonstration."}
                </p>
              </div>

              <div className="p-5 bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl space-y-3 shadow-xs">
                <span className="p-2 bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 rounded-xl inline-block">
                  <Star className="h-5 w-5" />
                </span>
                <h4 className="font-sans font-extrabold text-xs text-gray-900 dark:text-white">{isAr ? "مستودع البرومبت الذكي" : "Central Prompts Repository"}</h4>
                <p className="text-[11px] text-gray-400 leading-relaxed font-sans mt-0.5">
                  {isAr ? "قسم كامل لتنظيم ونسخ برومبتات وهياكل أسئلة الذكاء الاصطناعي مع إمكانية التصدير والوسم الفوري." : "Store, tag and rapidly retrieve system instructions and engineering prompts with a single tap of a button."}
                </p>
              </div>

            </div>
          </section>

          {/* SaaS Pricing structure presentation */}
          <section className="bg-gray-50 dark:bg-gray-950 rounded-3xl p-6 sm:p-10 border border-gray-205 dark:border-gray-850 text-center">
            <h3 className="font-sans font-black text-xl text-gray-950 dark:text-white">
              {isAr ? "خطط بأسعار مناسبة؟ بل مجاني 100% وإلى الأبد!" : "Simple, Transparent, and Always Free"}
            </h3>
            <p className="text-[11px] text-gray-400 font-sans mt-1">
              {isAr ? "يمكنك استضافة نسختك المستقلة بالكامل على خوادم مجانية لتدير بياناتك دون أي اشتراكات." : "Host your own local instance on premium global servers without any subscription fees."}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8 max-w-2xl mx-auto">
              
              {/* Free tier description */}
              <div className="p-6 bg-white dark:bg-gray-901 border-2 border-transparent dark:border-gray-850 rounded-2xl text-right flex flex-col justify-between">
                <div>
                  <span className="text-[10px] uppercase font-mono font-bold text-gray-400">LOCAL FREE EDITION</span>
                  <h4 className="text-lg font-sans font-black text-gray-900 dark:text-white mt-1">
                    {isAr ? "مجاني وشخصي" : "Local Solopreneur"}
                  </h4>
                  <p className="text-[11px] text-gray-400 mt-2 font-sans leading-relaxed">
                    {isAr ? "للأفراد والقرّاء والمطورين المستقلين لإدارة الروابط والبريد والدردشات مع كاش المتصفح." : "Deploy to Vercel/Netlify for free with 100% serverless local persistence."}
                  </p>
                </div>
                <div className="pt-6 border-t border-gray-100 dark:border-gray-850 mt-6">
                  <div className="text-xl font-sans font-black text-indigo-600 dark:text-indigo-400">$0</div>
                  <span className="text-[10px] text-gray-400 block font-bold">{isAr ? "إلى الأبد" : "Free Forever / Localhost"}</span>
                </div>
              </div>

              {/* Cloud tier description */}
              <div className="p-6 bg-white dark:bg-gray-901 border-2 border-indigo-500/30 rounded-2xl text-right flex flex-col justify-between relative overflow-hidden">
                <span className="absolute top-2 left-2 px-2 py-0.5 bg-indigo-600 text-white font-mono text-[8px] font-black rounded-md uppercase tracking-wider">
                  RECOMMENDED
                </span>
                <div>
                  <span className="text-[10px] uppercase font-mono font-bold text-indigo-500">INDEPENDENT CLOUD</span>
                  <h4 className="text-lg font-sans font-black text-indigo-600 dark:text-indigo-400 mt-1">
                    {isAr ? "سيرفر السحاب الخاص" : "Self-Hosted CDN"}
                  </h4>
                  <p className="text-[11px] text-gray-400 mt-2 font-sans leading-relaxed">
                    {isAr ? "أفضل خيار للاستضافة على حسابك الخاص في Vercel أو Github Pages مجاناً للتصفح من الهاتف والكمبيوتر." : "Host on custom domain with dynamic cloud integrations (Firebase free storage capacity)."}
                  </p>
                </div>
                <div className="pt-6 border-t border-gray-100 dark:border-gray-850 mt-6">
                  <div className="text-xl font-sans font-black text-gray-950 dark:text-white">$0 <span className="text-xs text-gray-400 font-bold">/ {isAr ? "سيرفر" : "serverless"}</span></div>
                  <span className="text-[10px] text-gray-500 block font-bold">{isAr ? "باستخدام دليل الاستضافة المدمج" : "Leverages hosting providers' free tiers"}</span>
                </div>
              </div>

            </div>
          </section>

          {/* Call to arms */}
          <section className="text-center py-6">
            <h4 className="font-sans font-extrabold text-sm text-gray-600 dark:text-gray-400">
              {isAr ? "جاهز لنشر موقع هبوط لشركتك ومشروعك؟" : "Ready to take full ownership of your SaaS platform?"}
            </h4>
            <div className="flex gap-4 justify-center items-center mt-3">
              <button
                onClick={() => setActiveTab("deploy")}
                className="text-xs font-sans font-black text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>{isAr ? "اطلع على دليل الرفع المجاني خطوة بخطوة ←" : "Explore step-by-step Free Hosting guide ←"}</span>
              </button>
            </div>
          </section>

        </div>
      )}

      {/* TAB B: FREE HOSTING PROVIDERS GUIDE & TUTORIALS */}
      {activeTab === "deploy" && (
        <div className="space-y-6 animate-fade-in" style={{ direction: isAr ? "rtl" : "ltr" }}>
          
          {/* Main Info warning about AI Studio and Free hosting */}
          <div className="p-4 bg-amber-500/10 dark:bg-amber-950/20 border border-amber-500/20 rounded-2xl flex items-start gap-4 text-right">
            <Info className="h-5 w-5 text-amber-500 shrink-0 mt-0.5 animate-pulse" />
            <div className="space-y-1">
              <h4 className="font-sans font-black text-xs text-amber-850 dark:text-amber-400">
                {isAr ? "تحذير هام ومساعدة حول النشر الخارجي وتجنب التكلفة" : "Important facts about hosting charges on cloud platform providers"}
              </h4>
              <p className="text-[11px] text-amber-700/90 dark:text-amber-300/80 leading-relaxed font-sans">
                {isAr 
                  ? "تحتاج الخدمات السحابية في هذا الاستوديو لاشتراك مدفوع لكي تنشر موقعك المباشر. ولكن لأن كود هذا البرنامج تم بناؤه بنظام كود SPA (موقع واجهة أمامية كامل)، يمكنك تحميل كود المشروع بصيغة ZIP مجاناً بالكامل ورفعه على Google Drive لتخزينه، أو سحبه مباشرة إلى موقع Netlify المجاني ليعمل موقعك الخاص مجاناً وباسمك دون دفع أي قرش!"
                  : "Google AI Studio leverages professional autoscaling containers, which requires premium subscription tier. Fortunately, this application is a standard client-side SPA (Single Page Application) made in standard Vite and React. This means you can host the static build on global CDN networks like Vercel, Netlify, or Github Pages completely for FREE, without any cost!"}
              </p>
            </div>
          </div>

          {/* Interactive Illustrated Guide: How to Export and Deploy */}
          <div className="bg-gradient-to-r from-indigo-50/10 to-indigo-500/5 dark:from-indigo-950/20 dark:to-indigo-950/10 border border-indigo-150/50 dark:border-indigo-900 rounded-3xl p-6 space-y-5 text-right">
            <h3 className="font-sans font-black text-sm text-indigo-700 dark:text-indigo-400 flex items-center gap-2">
              <Laptop className="h-4.5 w-4.5" />
              <span>{isAr ? "دليل مصوّر خطوة بخطوة: تنزيل الكود والرفع على Netlify و Google Drive" : "Step-by-Step Visualization: Code Download & Publishing"}</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              
              {/* Step 1 Visual */}
              <div className="bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 p-4 rounded-2xl space-y-3 relative overflow-hidden">
                <span className="absolute top-2 left-2 font-mono text-xs font-black text-indigo-200 dark:text-indigo-800">STEP 1</span>
                <span className="p-1 px-2.5 bg-indigo-50 dark:bg-indigo-950 text-[10px] font-sans font-bold text-indigo-600 rounded-lg inline-block">
                  {isAr ? "1. تصدير ملف الـ ZIP" : "1. Export ZIP"}
                </span>
                <p className="text-[11px] text-gray-500 font-sans leading-relaxed">
                  {isAr 
                    ? "انظر إلى أعلى يسار الشاشة (في شريط إعدادات استوديو جوجل). اضغط على زر التروس ⚙️ أو اضغط على القائمة المنسدلة للخيارات واختر:"
                    : "Look at the top-right toolbar of Google AI Studio platform, press 'Export to ZIP' or Github option."}
                </p>
                {/* Simulated Google AI Studio Menu Option */}
                <div className="p-2 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl bg-gray-50 dark:bg-gray-950 font-sans text-[10px] space-y-1.5 text-left" style={{ direction: "ltr" }}>
                  <div className="font-bold text-gray-400 text-[8px] uppercase tracking-wider">AI Studio Build Menu</div>
                  <div className="flex justify-between items-center text-gray-700 dark:text-gray-300">
                    <span>Export Codebase</span>
                    <span className="text-[8px] bg-emerald-500 text-white px-1 rounded font-bold">READY</span>
                  </div>
                  <div className="p-1 bg-white dark:bg-gray-901 rounded text-[9.5px] border border-gray-150 dark:border-gray-800 font-bold text-indigo-600 dark:text-indigo-400 text-center select-none cursor-pointer">
                    📥 Download &quot;smart-bookmark-email-manager.zip&quot;
                  </div>
                </div>
              </div>

              {/* Step 2 Visual */}
              <div className="bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 p-4 rounded-2xl space-y-3 relative overflow-hidden">
                <span className="absolute top-2 left-2 font-mono text-xs font-black text-indigo-200 dark:text-indigo-800">STEP 2</span>
                <span className="p-1 px-2.5 bg-emerald-50 dark:bg-emerald-950 text-[10px] font-sans font-bold text-emerald-600 rounded-lg inline-block">
                  {isAr ? "2. الرفع على Netlify Drop" : "2. Drop on Netlify"}
                </span>
                <p className="text-[11px] text-gray-500 font-sans leading-relaxed">
                  {isAr 
                    ? "الآن قم بفك الضغط عن الملف في كمبيوترك. ثم توجه للموقع المجاني الأسهل في العالم Netlify Drop عبر الرابط بالأسفل ثم اسحب مجلد المشروع إليه مباشرة!"
                    : "Extract download archive, navigate to Netlify Drop service and drag project directory structure."}
                </p>
                <div className="p-2 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center py-3">
                  <Globe className="h-6 w-6 text-emerald-500 animate-bounce mb-1" />
                  <a 
                    href="https://netlify.com/drop" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-[10px] text-indigo-600 hover:underline font-bold"
                  >
                    netlify.com/drop ↗
                  </a>
                </div>
              </div>

              {/* Step 3 Visual */}
              <div className="bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 p-4 rounded-2xl space-y-3 relative overflow-hidden">
                <span className="absolute top-2 left-2 font-mono text-xs font-black text-indigo-200 dark:text-indigo-800">STEP 3</span>
                <span className="p-1 px-2.5 bg-pink-50 dark:bg-pink-950 text-[10px] font-sans font-bold text-pink-650 rounded-lg inline-block">
                  {isAr ? "3. التخزين المضمون في Drive" : "3. Store on Google Drive"}
                </span>
                <p className="text-[11px] text-gray-500 font-sans leading-relaxed">
                  {isAr 
                    ? "إذا رغبت في مشاركة المشروع كملف مضغوط أو حفظه كنسخة احتياطية آمنة، قم برفع نفس ملف ZIP الذي قمت بتنزيله إلى Google Drive الخاص بك لمشاركته."
                    : "Save codebase on Google Drive folder paths and share zip link layout options directly."}
                </p>
                <div className="p-2 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center py-3">
                  <Cloud className="h-6 w-6 text-indigo-555 text-indigo-500 mb-1" />
                  <a 
                    href="https://drive.google.com" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-[10px] text-indigo-600 hover:underline font-bold"
                  >
                    drive.google.com ↗
                  </a>
                </div>
              </div>

            </div>
          </div>

          {/* Special Section: Mobil Deployment Guide - No dist folder needed on mobile! */}
          <div className="p-5 sm:p-6 bg-gradient-to-r from-emerald-500/5 via-indigo-500/5 to-transparent border border-emerald-500/20 rounded-3xl space-y-4 text-right">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <span className="p-1 px-2.5 bg-emerald-100 dark:bg-emerald-950/80 rounded-lg text-[9px] font-mono font-black animate-pulse">MOBILE HERO SOLUTION</span>
              <h3 className="font-sans font-black text-sm">{isAr ? "📱 دليل أصحاب الهواتف المحمولة: كيف تنشر موقعك مجاناً بدون الحاجة لمجلد 'dist'؟" : "Mobile Phone Publishing Option"}</h3>
            </div>

            <p className="text-xs text-gray-550 dark:text-gray-400 font-sans leading-relaxed">
              {isAr 
                ? "إذا كنت تعمل من هاتفك المحمول، فمن الطبيعي والأكيد ألا تجد مجلد باسم 'dist'! مجلد 'dist' لا يظهر إلا بعد عمل لعملية البناء والكومبايل التقني للمشروع عبر جهاز كمبيوتر. ولكن لا تقلق، هناك طريقة عبقرية وسهلة جداً توفرها سيرفرات Netlify و Vercel لتبني لك المجلد تلقائياً على خوادمها الخاصة مجاناً وبدون أي تلمس من هاتفك!" 
                : "Working entirely from your mobile interface? You don't need to compile or run npm commands manually. Cloud servers will automatically build and distribute standard React bundles when triggered."}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-sans text-xs">
              
              <div className="p-4 bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 rounded-2xl space-y-2">
                <span className="font-bold text-gray-900 dark:text-white block">🌐 {isAr ? "الطريقة الأسهل دائماً (GitHub + Netlify)" : "GitHub Sync Method"}</span>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                  {isAr 
                    ? "1. حمل الكود كملف ZIP من قائمة استوديو جوجل للتطوير.\n2. افتح موقع github.com من هاتفك وارفع الكود هناك مجاناً.\n3. سجل حساب مجاني في Netlify واربطه بحساب GitHub، واختر مشروعك وسيقوم Netlify ببناء الكود وتوليد مجلد 'dist' تلقائياً بدلاً منك ثانية بثانية ويعطيك رابطاً مجانياً مدى الحياة!"
                    : "Connect Netlify to your personal GitHub repository, and let Vercel handle production generation directly."}
                </p>
              </div>

              <div className="p-4 bg-white dark:bg-gray-901 border border-gray-150 dark:border-gray-800 rounded-2xl space-y-2">
                <span className="font-bold text-gray-900 dark:text-white block">📂 {isAr ? "طريقة الـ ZIP المباشر على Netlify Drop" : "Direct ZIP Upload Method"}</span>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                  {isAr 
                    ? "إذا رغبت في استخدام Netlify Drop دون GitHub، يمكنك تنزيل ملف الـ ZIP للمشروع من هاتفك، ومن ثم فك الضغط عنه من خلال أي مدير ملفات على هاتفك (مثل Files للـ iPhone أو Files Manager للأندرويد)، ثم ترفع مجلد الكود كاملاً ليعمل البناء في ثانية واحدة!"
                    : "Utilize zip files uncompressed inside mobile file viewer directories for direct drops."}
                </p>
              </div>

            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Provider 1: VERCEL (RECOMMENDED) */}
            <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <span className="px-2 py-0.5 bg-black text-white text-[9px] font-mono font-black rounded uppercase">
                  RECOMMENDED
                </span>
                <div className="flex items-center gap-1.5 justify-end">
                  <h4 className="font-sans font-black text-sm text-gray-900 dark:text-white">Vercel Cloud (مجاني دائماً)</h4>
                  <div className="p-1.5 bg-gray-50 dark:bg-gray-950 rounded-lg text-black">
                    <Cloud className="h-4.5 w-4.5" />
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-right font-sans">
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  {isAr 
                    ? "أسرع وأفضل منصة عالمية لمشاريع React/Vite مع شهادات SSL مجانية وتحديث فوري عند دفع كود البرمجة."
                    : "The premium zero-configuration architecture built specifically for modern front-end frameworks like React / Vite."}
                </p>

                <div className="bg-gray-50 dark:bg-gray-950 p-3 rounded-xl border border-gray-200/50 dark:border-gray-850 text-left font-mono text-[10px] space-y-2">
                  <p className="text-gray-500 font-bold border-b border-gray-200 dark:border-gray-800 pb-1 uppercase">Vite Build Output Setup:</p>
                  <div>npm install -g vercel</div>
                  <div>vercel login</div>
                  <div>vercel --prod</div>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-gray-850 dark:text-gray-200">🛠️ {isAr ? "خطوات الرفع الدقيقة:" : "Deployment Steps:"}</p>
                  <ul className="list-disc leading-relaxed text-gray-500 dark:text-gray-400 mr-4 pl-0">
                    <li>{isAr ? "قم بتنزيل ملف الـ ZIP للمشروع بالضغط على الإعدادات ثم تصدير وتنزيل." : "Export app as a .ZIP archive from AI Studio's settings menu."}</li>
                    <li>{isAr ? "سجل حساب مجاني على موقع Vercel باستخدام حساب GitHub الخاص بك." : "Create a free personal profile on vercel.com linked to your GitHub account."}</li>
                    <li>{isAr ? "قم برفع الملف أو استيراد المستودع، المنصة ستكتشف تلقائياً إعدادات Vite وتنهي النشر خلال 20 ثانية فقط!" : "Import repository contents, and Vercel will automatically configure compilation. Live in seconds!"}</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Provider 2: GITHUB PAGES */}
            <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 text-[9px] font-mono font-bold rounded uppercase">
                  100% OPEN SOURCE
                </span>
                <div className="flex items-center gap-1.5 justify-end">
                  <h4 className="font-sans font-black text-sm text-gray-900 dark:text-white">GitHub Pages (استضافة كود مجانية)</h4>
                  <div className="p-1.5 bg-gray-50 dark:bg-gray-950 rounded-lg text-gray-800 dark:text-gray-200">
                    <Github className="h-4.5 w-4.5" />
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-right font-sans">
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  {isAr 
                    ? "الخيار الأفضل للمفتوح المصدر والمستودعات العامة، حيث يتيح لك GitHub بناء مشروعك مجاناً عبر Actions ونشره فترات طويلة."
                    : "Ideal for open-source repositories. Hosted directly on your GitHub organization or personal domain cluster under github.io."}
                </p>

                <div className="bg-gray-50 dark:bg-gray-950 p-3 rounded-xl border border-gray-200/50 dark:border-gray-850 text-left font-mono text-[10px] space-y-2">
                  <p className="text-gray-500 font-bold border-b border-gray-200 dark:border-gray-800 pb-1 uppercase">deploy Script in package.json:</p>
                  <div>&quot;deploy&quot;: &quot;gh-pages -d dist&quot;</div>
                  <div>npm run build</div>
                  <div>npm run deploy</div>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-gray-850 dark:text-gray-200">🛠️ {isAr ? "خطوات الرفع الدقيقة:" : "Deployment Steps:"}</p>
                  <ul className="list-disc leading-relaxed text-gray-500 dark:text-gray-400 mr-4 pl-0">
                    <li>{isAr ? "افتح مستودع عام جديد على Github وادفع كود المشروع إليه." : "Create a clean public repository under your personal GitHub profile."}</li>
                    <li>{isAr ? "أضف حزمة 'gh-pages' كقسم تطوير داخل مشروع الـ node." : "Install 'gh-pages' dev package and configure repository target url."}</li>
                    <li>{isAr ? "قم بالبناء والرفع، ستنبثق لك لوحة تحكم مجانية مباشرة تحت رابط خاص بك مجاناً." : "Generate assets with 'npm run build' and push to gh-pages branch to deploy manually."}</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Provider 3: NETLIFY */}
            <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <span className="px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-650 text-[9px] font-mono font-bold rounded uppercase">
                  DRAG & DROP READY
                </span>
                <div className="flex items-center gap-1.5 justify-end">
                  <h4 className="font-sans font-black text-sm text-gray-900 dark:text-white">Netlify (الرفع السريع بمجرد السحب)</h4>
                  <div className="p-1.5 bg-gray-50 dark:bg-gray-950 rounded-lg text-emerald-555">
                    <Globe className="h-4.5 w-4.5" />
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-right font-sans">
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  {isAr 
                    ? "يتيح لك Netlify رفع مجلد الـ dist الفعلي للمشروع مباشرة بالسحب والإلقاء في المتصفح دون الحاجة لكتابة كود في سطر الأوامر."
                    : "Enables instant deployment by dragging and dropping folder build bundles inside direct browser terminal dashboard."}
                </p>

                <div className="space-y-2 text-right">
                  <p className="font-bold text-gray-850 dark:text-gray-200">🛠️ {isAr ? "طريقة السحب والإفلات فائقة السرعة:" : "Zero-terminal GUI drag & drop:"}</p>
                  <ol className="list-decimal leading-relaxed text-gray-500 dark:text-gray-400 mr-4 pl-0">
                    <li>{isAr ? "افتح موجه الأوامر في الكود هنا وقم ببناء المشروع." : "Verify the production bundle via 'npm run build' inside project root directory."}</li>
                    <li>{isAr ? "تأكد من تعبئة وتشكيل ملف مجلد الـ 'dist' الذي يضم ملفات الأكواد الثنائية." : "Download compiled static files generated inside './dist' directory folder."}</li>
                    <li>{isAr ? "توجه إلى netlify.com/drop وقم بإسقاط مجلد dist هناك. سينشئ لك المنصة رابطاً موثقاً فوراً!" : "Drag 'dist' folder and drop directly on netlify.com/drop. Instant web server deployment is achieved!"}</li>
                  </ol>
                </div>
              </div>
            </div>

            {/* Provider 4: FIREBASE HOSTING */}
            <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <span className="px-2 py-0.5 bg-amber-50 dark:bg-amber-950/40 text-amber-650 text-[9px] font-mono font-bold rounded uppercase">
                  SCALABLE STORAGE
                </span>
                <div className="flex items-center gap-1.5 justify-end">
                  <h4 className="font-sans font-black text-sm text-gray-900 dark:text-white">Firebase Hosting (تكامل سيرفرات جوجل)</h4>
                  <div className="p-1.5 bg-gray-50 dark:bg-gray-950 rounded-lg text-amber-500">
                    <Server className="h-4.5 w-4.5" />
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-right font-sans">
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  {isAr 
                    ? "أفضل بنية تحتية مجانية تماماً من خوادم جوجل لنشر المواقع الثابتة مع إمكانية استخدام قواعد بيانات Firestore المدمجة."
                    : "Premium Google global cache networks. Scales continuously with automated CLI and links naturally with Cloud storage databases."}
                </p>

                <div className="bg-gray-50 dark:bg-gray-950 p-3 rounded-xl border border-gray-200/50 dark:border-gray-850 text-left font-mono text-[10px] space-y-1">
                  <p className="text-gray-500 font-bold border-b border-gray-200 dark:border-gray-800 pb-1 uppercase">Firebase CLI:</p>
                  <div>npm install -g firebase-tools</div>
                  <div>firebase login</div>
                  <div>firebase init hosting</div>
                  <div>firebase deploy</div>
                </div>
              </div>
            </div>

          </div>

          {/* Important configuration files checklist */}
          <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-5 space-y-3">
            <h4 className="font-sans font-black text-xs text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
              📝 {isAr ? "الملفات التي يجب التأكد منها عند النقل لأي سيرفر خارجي:" : "Essential Deployment Checklist:"}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-sans text-xs">
              <div className="p-3 bg-gray-50 dark:bg-gray-950 rounded-xl space-y-1">
                <span className="font-bold block">1. package.json</span>
                <span className="text-[11px] text-gray-400">{isAr ? "أن يضم كافة الحزم والأكواد البرمجية للعمل دون تفاعل مفقود." : "Verify correct script assignments and lucide/recharts package lists."}</span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-950 rounded-xl space-y-1">
                <span className="font-bold block">2. vite.config.ts</span>
                <span className="text-[11px] text-gray-400">{isAr ? "إعدادات منافذ البناء وخادم العرض التوضيحي للتشغيل المباشر." : "Standard React/Vite plugins and host configurations configured correctly."}</span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-gray-950 rounded-xl space-y-1">
                <span className="font-bold block">3. index.html</span>
                <span className="text-[11px] text-gray-400">{isAr ? "الصفحة الخارجية التي تشغل كود الـ main وتضم وسم العرض." : "Vite module entries and meta tag parameters initialized on client load."}</span>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* TAB CX: THE INTEGRATED SANDBOX PRESETS / INTERACTIVE LAUNCHPAD */}
      {activeTab === "presets" && (
        <div className="space-y-6 animate-fade-in text-right" style={{ direction: isAr ? "rtl" : "ltr" }}>
          
          <div className="p-5 bg-indigo-600/5 dark:bg-indigo-950/20 border border-indigo-150 dark:border-indigo-900 rounded-3xl space-y-2">
            <h3 className="font-sans font-black text-base text-indigo-700 dark:text-indigo-400 flex items-center gap-2">
              <Zap className="h-5 w-5 text-amber-500 animate-bounce" />
              <span>
                {isAr ? "لوحة التجهيز الفوري وتخطي قيود الدفع (Sandbox Bypass & Dev Pack)" : "Immediate Config Sandbox & Credentials Bypass"}
              </span>
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-sans leading-relaxed">
              {isAr 
                ? "هل تريد تشغيل نسختك على السيرفرات المجانية فورا دون دفع دولار واحد؟ قمنا بإعداد وتجهيز كافة الأدوات، كلمات السر المطلوبة، عناوين الآي بي (IPs)، والبريد الإلكتروني الوهمي لتتخطى أي حواجز دفع بسهولة مطلقة."
                : "Need rapid, zero-friction launching? We compiled throwaway test credentials, bypass proxy IPs, standard passwords, and staging database connection links so you get 100% free sandbox execution instantly."}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* 1. DYNAMIC TEST EMAIL GENERATOR */}
            <div className="bg-white dark:bg-gray-901 border border-gray-150/60 dark:border-gray-800/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <span className="px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-450 text-[9px] font-mono font-bold rounded-md uppercase">
                  SIMULATION INBOX
                </span>
                <h4 className="font-sans font-black text-xs text-gray-900 dark:text-white">
                  ✉️ {isAr ? "مولد إيميلات الفحص وصناديق الاختبار" : "Dynamic Test Email & Port Engine"}
                </h4>
              </div>

              <p className="text-[11px] text-gray-400 font-sans leading-relaxed">
                {isAr 
                  ? "اضغط لتوليد بريد إلكتروني عشوائي مؤقت مع كلمة سر مجهزة وعنوان آي بي وهمي لتسجيل واستضافة حسابات الفحص المجانية على أي منصة." 
                  : "Click the generator to spawn a temporary email sandbox profile, with immediate staging storage passwords and bypass gateway routing."}
              </p>

              {tempInbox ? (
                <div className="space-y-2 text-left font-mono text-[10.5px] bg-gray-50 dark:bg-gray-950 p-3.5 rounded-xl border border-gray-200/50 dark:border-gray-850">
                  <div className="flex justify-between items-center border-b border-gray-150 dark:border-gray-801 pb-1.5">
                    <button 
                      onClick={() => handleCopyText(tempInbox.email, "email")}
                      className="text-[9px] bg-indigo-50 dark:bg-indigo-950 hover:bg-indigo-100 text-indigo-650 px-2 py-0.5 rounded font-sans transition cursor-pointer"
                    >
                      {copiedText === "email" ? (isAr ? "✓ تم النسخ!" : "✓ Copied!") : (isAr ? "نسخ الكل" : "Copy")}
                    </button>
                    <span className="text-gray-450 truncate pr-2">{tempInbox.email}</span>
                    <span className="font-bold text-gray-550 shrink-0 font-sans">{isAr ? "البريد المؤقت:" : "Mail:"}</span>
                  </div>

                  <div className="flex justify-between items-center border-b border-gray-150 dark:border-gray-810 py-1.5">
                    <button 
                      onClick={() => handleCopyText(tempInbox.pass, "pass")}
                      className="text-[9px] bg-indigo-50 dark:bg-indigo-950 hover:bg-indigo-100 text-indigo-650 px-2 py-0.5 rounded font-sans transition cursor-pointer"
                    >
                      {copiedText === "pass" ? (isAr ? "✓ تم النسخ!" : "✓ Copied!") : (isAr ? "نسخ" : "Copy")}
                    </button>
                    <span className="text-gray-450">{tempInbox.pass}</span>
                    <span className="font-bold text-gray-550 shrink-0 font-sans">{isAr ? "باسورد تجريبي:" : "Password:"}</span>
                  </div>

                  <div className="flex justify-between items-center border-b border-gray-150 dark:border-gray-810 py-1.5">
                    <button 
                      onClick={() => handleCopyText(tempInbox.ip, "ip")}
                      className="text-[9px] bg-indigo-50 dark:bg-indigo-950 hover:bg-indigo-100 text-indigo-650 px-2 py-0.5 rounded font-sans transition cursor-pointer"
                    >
                      {copiedText === "ip" ? (isAr ? "✓ تم النسخ!" : "✓ Copied!") : (isAr ? "نسخ" : "Copy")}
                    </button>
                    <span className="text-emerald-500 font-bold">{tempInbox.ip}</span>
                    <span className="font-bold text-gray-550 shrink-0 font-sans">{isAr ? "عنوان IP الفحص:" : "Staging IP:"}</span>
                  </div>

                  <div className="flex justify-between items-center pt-1.5">
                    <button 
                      onClick={() => handleCopyText(tempInbox.server, "server")}
                      className="text-[9px] bg-indigo-50 dark:bg-indigo-950 hover:bg-indigo-100 text-indigo-650 px-2 py-0.5 rounded font-sans transition cursor-pointer"
                    >
                      {copiedText === "server" ? (isAr ? "✓ تم النسخ!" : "✓ Copied!") : (isAr ? "نسخ" : "Copy")}
                    </button>
                    <span className="text-gray-450 text-[9px] truncate pl-2">{tempInbox.server}</span>
                    <span className="font-bold text-gray-550 shrink-0 font-sans">{isAr ? "بوابة الخادم:" : "Server Port:"}</span>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center bg-gray-50 dark:bg-gray-950 border border-dashed border-gray-200 dark:border-gray-800 rounded-xl">
                  <p className="text-[11px] text-gray-400 italic font-mono mb-2">No active Sandbox generated yet</p>
                </div>
              )}

              <button
                type="button"
                onClick={generateTempInbox}
                className="w-full py-2.5 bg-indigo-605 bg-indigo-600 hover:bg-indigo-755 hover:bg-indigo-700 text-white rounded-xl text-xs font-sans font-black flex items-center justify-center gap-1.5 cursor-pointer shadow-md transition"
              >
                <RefreshCw className="h-4 w-4 animate-spin-slow" />
                <span>{isAr ? "⚡ توليد بريد ومقاييس فحص عشوائية فوراً" : "⚡ Generate Throwaway Sandbox Credentials"}</span>
              </button>
            </div>

            {/* 2. CLOUD DATABASE FREE PRESETS */}
            <div className="bg-white dark:bg-gray-901 border border-gray-150/60 dark:border-gray-800/80 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
                <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950 text-indigo-750 text-[9px] font-mono font-bold rounded-md uppercase">
                  FREE TIERS PRE-SETUP
                </span>
                <h4 className="font-sans font-black text-xs text-gray-900 dark:text-white">
                  📁 {isAr ? "بيانات وباسوردات قواعد البيانات المجانية" : "Free Staging Database Credentials"}
                </h4>
              </div>

              <p className="text-[11px] text-gray-400 font-sans leading-relaxed">
                {isAr 
                  ? "روابط وباسوردات الاتصال لخوادم قواعد البيانات المجانية فائقة السرعة لاستخدامها محلياً دون أي مجهود." 
                  : "Staging sandbox database connection keys structured to work naturally under free server restrictions."}
              </p>

              <div className="space-y-2 text-left font-mono text-[10px] bg-gray-50 dark:bg-gray-950 p-3.5 rounded-xl border border-gray-200/50 dark:border-gray-850">
                
                <div className="space-y-1">
                  <div className="flex justify-between items-center text-gray-400 border-b border-gray-200 dark:border-gray-850 pb-1">
                    <span className="text-[9px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-400 px-1 py-0.2 rounded">POSTGRES free staging</span>
                    <span className="font-sans font-black text-xs">{isAr ? "رابط الـ URI المجاني لقاعدة البيانات" : "Postgres URI link"}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={() => handleCopyText("postgresql://postgres:smartpass123@free-db-sandbox.internal:5432/bookmarks_db", "db-uri")}
                      className="text-[9px] bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-650 px-2 py-0.5 rounded font-sans transition cursor-pointer"
                    >
                      {copiedText === "db-uri" ? (isAr ? "تم!" : "Copied!") : (isAr ? "نسخ" : "Copy")}
                    </button>
                    <span className="text-gray-450 truncate max-w-[200px]">postgresql://postgres:smartpass123@free-db...</span>
                  </div>
                </div>

                <div className="space-y-1 pt-2 border-t border-gray-200 dark:border-gray-850 mt-2">
                  <div className="flex justify-between items-center text-gray-400 border-b border-gray-200 dark:border-gray-850 pb-1">
                    <span className="text-[9px] bg-indigo-100 text-indigo-820 dark:bg-indigo-950/80 dark:text-indigo-400 px-1 py-0.2 rounded">ADMIN CREDENTIALS</span>
                    <span className="font-sans font-black text-xs">{isAr ? "سيرفر البورت الافتراضي وكلمة السر" : "Host master credentials"}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 font-mono text-[10px]">
                    <span className="text-gray-450">IP Host: <strong className="text-indigo-455">127.0.0.1:3000</strong></span>
                    <span className="text-gray-450">Pass: <strong className="text-emerald-500">smartpass123</strong></span>
                  </div>
                </div>

              </div>
            </div>

          </div>

          {/* 3. FREE BYPASS LINKS AND NETWORK GATEWAYS */}
          <div className="bg-white dark:bg-gray-901 border border-gray-150/60 dark:border-gray-800/80 rounded-2xl p-5 space-y-4">
            <h4 className="font-sans font-black text-xs text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
              🔗 {isAr ? "الروابط المجانية والبوابات الجاهزة لرفع موقعك بلمسة واحدة" : "Instant Launch links & free gateways"}
            </h4>

            <p className="text-xs text-gray-450 leading-relaxed font-sans">
              {isAr 
                ? "يمكنك استخدام هذه البوابات المباشرة لرفع ملف الكود المضغوط فورا، أو لتنظيف روابطك وحساباتك." 
                : "Utilize these outbound trigger paths to drop files or test APIs dynamically without registration."}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-sans text-xs">
              
              <a 
                href="https://netlify.com/drop" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3.5 bg-gray-50 dark:bg-gray-950 rounded-xl hover:border-indigo-500 hover:bg-indigo-50/10 border border-transparent transition cursor-pointer"
              >
                <div className="text-right">
                  <span className="font-extrabold block text-gray-900 dark:text-white">Netlify Drag & Drop 🌐</span>
                  <span className="text-[10px] text-gray-400">{isAr ? "ارفع مجلد dist هنا مباشرة مجاناً" : "Drag target dist folder here for free URL"}</span>
                </div>
                <ExternalLink className="h-4 w-4 text-indigo-500" />
              </a>

              <a 
                href="https://vercel.com/new" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3.5 bg-gray-50 dark:bg-gray-950 rounded-xl hover:border-indigo-500 hover:bg-indigo-50/10 border border-transparent transition cursor-pointer"
              >
                <div className="text-right">
                  <span className="font-extrabold block text-gray-900 dark:text-white">Vercel project sync ⚡</span>
                  <span className="text-[10px] text-gray-400">{isAr ? "اربط مستودع الكود جيت لبناء فوري" : "Link free github repo with easy step setup"}</span>
                </div>
                <ExternalLink className="h-4 w-4 text-indigo-500" />
              </a>

              <a 
                href="https://temp-mail.16.5" 
                onClick={(e) => { e.preventDefault(); generateTempInbox(); }}
                className="flex items-center justify-between p-3.5 bg-gray-50 dark:bg-gray-950 rounded-xl hover:border-indigo-500 hover:bg-indigo-50/10 border border-transparent transition cursor-pointer"
              >
                <div className="text-right">
                  <span className="font-extrabold block text-gray-900 dark:text-white">Staging Test Inbox 📧</span>
                  <span className="text-[10px] text-gray-400">{isAr ? "توليد كود وباص البرودكشن الحقيقي" : "Deploy dynamic random key generators"}</span>
                </div>
                <RefreshCw className="h-4 w-4 text-indigo-550 animate-spin-slow" />
              </a>

            </div>
          </div>

        </div>
      )}

      {/* TAB C: THE COMPLETE MASTER AI PROJECT BLUEPRINT PROMPT */}
      {activeTab === "prompt" && (
        <div className="space-y-4 animate-fade-in text-right" style={{ direction: isAr ? "rtl" : "ltr" }}>
          
          <div className="space-y-1.5">
            <h3 className="font-sans font-black text-sm text-gray-900 dark:text-white">
              {isAr ? "📋 البرومبت التقني المعتمد والمخطط البرمجي الشامل" : "📋 The Absolute Master Project Blueprint Prompt"}
            </h3>
            <p className="text-[11.5px] text-gray-400 font-sans">
              {isAr 
                ? "انسخ هذا البرومبت بالكامل وضعه في أي شات بوت ذكاء اصطناعي آخر (مثل Gemini Advanced أو Claude) لإعادة إنتاج أو تعديل هذا البرنامج ذو الميزات الفائقة خطوة بخطوة." 
                : "Copy the following system parameters and prompt context, and feed it into any advanced AI agent/assistant to scaffold or expand this product precisely."}
            </p>
          </div>

          {/* Copy Prompt Console Wrapper */}
          <div className="relative bg-gray-950 border border-gray-800 rounded-2xl overflow-hidden shadow-2xl">
            
            {/* Command Bar Header */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-gray-901 border-b border-gray-800 font-mono text-[10px] text-gray-400" style={{ direction: 'ltr' }}>
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-500 animate-ping" />
                <span>SYSTEM_PROMPT_CONFIG.MD</span>
              </div>

              <button
                type="button"
                onClick={handleCopyPrompt}
                className="px-3 py-1 bg-gray-800 hover:bg-indigo-650 text-white rounded-md text-[10px] font-sans font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                {copiedPrompt ? (
                  <>
                    <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                    <span>{isAr ? "تم النسخ!" : "Copied Prompt!"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>{isAr ? "نسخ البرومبت" : "Copy Prompt Text"}</span>
                  </>
                )}
              </button>
            </div>

            {/* Prompt Code Body */}
            <div className="p-4 overflow-x-auto text-[11px] font-mono text-gray-200 select-text leading-relaxed text-left" style={{ direction: 'ltr', maxHeight: "400px" }}>
              <pre className="whitespace-pre-wrap font-sans">{systemPrompt}</pre>
            </div>

          </div>

          <p className="text-[10px] text-gray-400 italic font-sans text-center mt-2">
            💡 {isAr ? "تلميح: هذا البرومبت يضم معايير التصدير وبنية التليمتري وسياق إدارة الحسابات والروابط الفعالة." : "Pro tip: This prompt encapsulates UI/UX parameters, telemetry socket rules, and custom folder mappings."}
          </p>

        </div>
      )}

    </div>
  );
}
