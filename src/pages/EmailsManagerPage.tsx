/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import { EmailContact, Folder, PriorityType, CategoryType } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import { 
  Mail, Search, Plus, Filter, RefreshCw, Star, Trash2, Edit, CheckCircle2, 
  AlertTriangle, PhoneCall, Grid, List, Shield, FolderGit, Layers, CheckSquare, 
  Settings, Users, Network, ExternalLink, Sparkles, Activity
} from "lucide-react";
import { EmailCard } from "../components/emails/EmailCard";
import { RealTimeEmailManager } from "../components/emails/RealTimeEmailManager";

interface EmailsManagerPageProps {
  emails: EmailContact[];
  folders: Folder[];
  onAddEmail: () => void;
  onEditEmail: (contact: EmailContact) => void;
  onDeleteEmail: (id: string) => void;
  onToggleEmailFavorite: (contact: EmailContact) => void;
  onRecordEmailTouch: (id: string) => void;
  onMoveToFolder: (itemId: string, itemType: "bookmark" | "email", folderId: string | null) => void;
  onMergeDuplicates?: () => Promise<{ mergedBookmarks: number; mergedEmails: number }>;
}

export function EmailsManagerPage({
  emails,
  folders,
  onAddEmail,
  onEditEmail,
  onDeleteEmail,
  onToggleEmailFavorite,
  onRecordEmailTouch,
  onMoveToFolder,
  onMergeDuplicates
}: EmailsManagerPageProps) {
  const { t, language } = useLanguage();
  const isAr = language === "ar";

  // Tab state: "directory" | "realtime"
  const [subTab, setSubTab] = useState<"directory" | "realtime">("directory");
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "info"; text: string } | null>(null);

  // Viewing layout modes: "grid" | "table"
  const [layoutMode, setLayoutMode] = useState<"grid" | "table">("grid");

  // Filtering states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
  const [selectedPriority, setSelectedPriority] = useState<PriorityType | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "verified" | "disposable" | "favorite">("all");

  // Sorting
  const [sortBy, setSortBy] = useState<"name" | "frequency" | "recent">("recent");

  // Domain categorization summary
  const domainStatMap = useMemo(() => {
    const stats: Record<string, number> = {};
    emails.forEach(e => {
      const suffix = e.domain || e.email.split("@")[1] || "other";
      stats[suffix] = (stats[suffix] || 0) + 1;
    });
    return Object.entries(stats).sort((a, b) => b[1] - a[1]);
  }, [emails]);

  // Combined filters application
  const processedEmails = useMemo(() => {
    let result = [...emails];

    // 1. Search filter name, email, company or notes
    if (searchQuery.trim()) {
      const lowerQuery = searchQuery.toLowerCase().trim();
      result = result.filter(e => 
        e.name?.toLowerCase().includes(lowerQuery) ||
        e.email.toLowerCase().includes(lowerQuery) ||
        e.company?.toLowerCase().includes(lowerQuery) ||
        e.notes?.toLowerCase().includes(lowerQuery)
      );
    }

    // 2. Filter by Domain Suffix Slices
    if (selectedDomain) {
      result = result.filter(e => {
        const itemDomain = e.domain || e.email.split("@")[1] || "other";
        return itemDomain.toLowerCase() === selectedDomain.toLowerCase();
      });
    }

    // 3. Filter by priority
    if (selectedPriority) {
      result = result.filter(e => e.priority === selectedPriority);
    }

    // 4. Filter by category
    if (selectedCategory) {
      result = result.filter(e => e.category === selectedCategory);
    }

    // 5. Filter by specific Folder ID
    if (selectedFolderId) {
      result = result.filter(e => e.folderId === selectedFolderId);
    }

    // 6. Security states
    if (statusFilter === "verified") {
      result = result.filter(e => e.verified);
    } else if (statusFilter === "disposable") {
      result = result.filter(e => e.isDisposable);
    } else if (statusFilter === "favorite") {
      result = result.filter(e => e.favorite);
    }

    // Sort mappings
    if (sortBy === "name") {
      result.sort((a,b) => (a.name || "").localeCompare(b.name || ""));
    } else if (sortBy === "frequency") {
      result.sort((a,b) => (b.communicationCount || 0) - (a.communicationCount || 0));
    } else {
      // Recent insertion first
      result.sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    return result;
  }, [emails, searchQuery, selectedDomain, selectedPriority, selectedCategory, selectedFolderId, statusFilter, sortBy]);

  // Mass action handlers with inline feedback
  const handleStarAllHighPriority = async () => {
    const highPriorities = emails.filter(e => e.priority === PriorityType.HIGH && !e.favorite);
    if (highPriorities.length === 0) {
      setActionMessage({
        type: "info",
        text: isAr ? "جميع جهات الاتصال ذات الأولوية العالية مفضلة بالفعل." : "All high-priority contacts are already favorited."
      });
      return;
    }
    for (const item of highPriorities) {
      await onToggleEmailFavorite(item);
    }
    setActionMessage({
      type: "success",
      text: isAr ? `تم تفضيل عدد (${highPriorities.length}) من حسابات الأولوية العالية.` : `Favorited (${highPriorities.length}) high-priority contacts.`
    });
  };

  const handleMergeDuplicateContacts = async () => {
    const emailsCountMap: Record<string, number> = {};
    emails.forEach(e => {
      const norm = e.email.trim().toLowerCase();
      emailsCountMap[norm] = (emailsCountMap[norm] || 0) + 1;
    });
    const duplicates = Object.values(emailsCountMap).filter(v => v > 1).length;
    if (duplicates === 0) {
      setActionMessage({
        type: "info",
        text: isAr ? "لا توجد أي عناوين بريد مكررة في قاعدة البيانات." : "No duplicate contacts found with identical email addresses."
      });
      return;
    }
    if (onMergeDuplicates) {
      const res = await onMergeDuplicates();
      setActionMessage({
        type: "success",
        text: isAr
          ? `تم دمج (${res.mergedEmails}) جهات اتصال مكررة بنجاح.`
          : `Merged (${res.mergedEmails}) duplicate email contacts.`
      });
    } else {
      setActionMessage({
        type: "info",
        text: isAr
          ? `تم اكتشاف (${duplicates}) عناوين بريد مكررة.`
          : `Detected (${duplicates}) duplicate email entries.`
      });
    }
  };

  return (
    <div className="space-y-6" id="emails_advanced_control_page">
      {actionMessage && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-3 ${
            actionMessage.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300"
              : "bg-indigo-50 dark:bg-indigo-950/30 border-indigo-200 dark:border-indigo-900/40 text-indigo-700 dark:text-indigo-300"
          }`}
        >
          <span>{actionMessage.text}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-xs font-bold opacity-75 hover:opacity-100 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
      
      {/* Dynamic Sub-navigation / Mode Switcher bar */}
      <div className="flex border-b border-gray-150 dark:border-gray-800" style={{ direction: isAr ? "rtl" : "ltr" }}>
        <button
          onClick={() => setSubTab("directory")}
          className={`px-5 py-3 text-xs font-sans font-black tracking-wider transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
            subTab === "directory"
              ? "border-indigo-600 text-indigo-700 dark:text-indigo-400 font-extrabold"
              : "border-transparent text-gray-500 hover:text-gray-950 dark:hover:text-gray-300"
          }`}
        >
          <Users className="h-4 w-4 text-indigo-505" />
          <span>{isAr ? "دليل جهات اتصال البريد" : "Email Contacts Directory"}</span>
        </button>

        <button
          onClick={() => setSubTab("realtime")}
          className={`px-5 py-3 text-xs font-sans font-black tracking-wider transition-all border-b-2 flex items-center gap-2 cursor-pointer relative ${
            subTab === "realtime"
              ? "border-emerald-500 text-emerald-600 dark:text-emerald-400 font-extrabold"
              : "border-transparent text-gray-500 hover:text-gray-950 dark:hover:text-gray-300"
          }`}
        >
          <Activity className="h-4 w-4 text-emerald-505 animate-pulse" />
          <span>{isAr ? "مستمع رموز التحقق والبريد الفوري" : "Live Code Listener / Temp Inbox"}</span>
          <span className="absolute top-1.5 right-1 px-1 py-0.2 rounded bg-emerald-500 text-white font-mono text-[8px] tracking-tight scale-90 animate-pulse font-black leading-none">
            LIVE
          </span>
        </button>
      </div>

      {subTab === "realtime" ? (
        <RealTimeEmailManager language={language} />
      ) : (
        <>
          {/* 1. Upper Statistics Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" style={{ direction: isAr ? "rtl" : "ltr" }}>
        
        {/* Total valid accounts */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 p-4 rounded-2xl shadow-xs">
          <p className="text-[10px] font-sans font-bold text-gray-400 uppercase tracking-widest">{isAr ? "إجمالي الإيميلات المنظمة" : "Total Contacts"}</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-mono font-black text-gray-950 dark:text-white">{emails.length}</span>
            <span className="text-[10px] text-emerald-500 font-sans font-semibold">✓ {isAr ? "قنوات منشأة" : "ready"}</span>
          </div>
        </div>

        {/* Verified Accounts count */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 p-4 rounded-2xl shadow-xs">
          <p className="text-[10px] font-sans font-bold text-gray-400 uppercase tracking-widest">{isAr ? "حسابات موثقة ومؤكدة" : "Certified Verified"}</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-mono font-black text-emerald-600 dark:text-emerald-400">
              {emails.filter(e => e.verified).length}
            </span>
            <span className="text-[10px] text-indigo-500 font-sans font-semibold">({Math.round((emails.filter(e => e.verified).length / Math.max(1, emails.length)) * 100)}%)</span>
          </div>
        </div>

        {/* Disposable Warning Count */}
        <div className="bg-white dark:bg-gray-910 border border-gray-250 dark:border-gray-800 p-4 rounded-2xl shadow-xs">
          <p className="text-[10px] font-sans font-bold text-gray-400 uppercase tracking-widest">{isAr ? "تحت الحماية الإضافية (مؤقت)" : "Spam Disposable Flags"}</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-mono font-black text-amber-500">
              {emails.filter(e => e.isDisposable).length}
            </span>
            <span className="text-[10px] text-amber-500 font-sans font-bold">{isAr ? "مفلترة" : "alerts"}</span>
          </div>
        </div>

        {/* Domains density indicator */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 p-4 rounded-2xl shadow-xs">
          <p className="text-[10px] font-sans font-bold text-gray-400 uppercase tracking-widest">{isAr ? "مزودي الخدمات والشركات" : "Unique Domains Suffix"}</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-xl font-mono font-black text-indigo-650 dark:text-indigo-400">
              {domainStatMap.length}
            </span>
            <span className="text-[10px] text-gray-400 font-sans">{isAr ? "سيرفر بريدي" : "servers"}</span>
          </div>
        </div>

      </div>

      {/* 2. Primary Layout Workspace: Filtering drawer & domain panels */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6" style={{ direction: isAr ? "rtl" : "ltr" }}>
        
        {/* Left column sidebar for advanced groupings (Domains list + fast filters) */}
        <div className="col-span-1 space-y-4" id="emails-navigation-groupings">
          
          {/* Domains Group Directory */}
          <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-4 space-y-3">
            <h4 className="font-sans font-black text-xs text-gray-905 dark:text-white flex items-center justify-between">
              <span className="text-[9px] font-mono text-indigo-500 uppercase">Provider sorting</span>
              <span className="flex items-center gap-1.5 justify-end">
                {isAr ? "أدلة الخوادم والنطاقات" : "Domain Provider Directory"}
                <FolderGit className="h-4 w-4 text-indigo-600" />
              </span>
            </h4>
            <p className="text-[10px] text-gray-400 font-sans">
              {isAr ? "احصر ورتب الحسابات والاتصالات بمزود بريدك الإلكتروني بنقرة واحدة:" : "Group your saved email credentials instantly by domain endpoint suffix:"}
            </p>

            <div className="space-y-1 max-h-48 overflow-y-auto pr-1" id="domains_directory_scroller">
              <button
                type="button"
                onClick={() => setSelectedDomain(null)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                  selectedDomain === null 
                    ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400" 
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850"
                }`}
              >
                <span>{emails.length} {isAr ? "حساب" : "emails"}</span>
                <span>{isAr ? "✓ جميع الحسابات" : "✓ View All Ranges"}</span>
              </button>

              {domainStatMap.map(([suffix, qty]) => (
                <button
                  key={suffix}
                  type="button"
                  onClick={() => setSelectedDomain(selectedDomain === suffix ? null : suffix)}
                  className={`w-full flex items-center justify-between px-3 py-1.8 rounded-lg text-xs font-sans transition cursor-pointer border ${
                    selectedDomain === suffix 
                      ? "bg-indigo-50 dark:bg-indigo-900/30 border-indigo-200 text-indigo-650 dark:text-indigo-400 font-bold" 
                      : "border-transparent text-gray-600 dark:text-gray-400 hover:bg-gray-50/50 dark:hover:bg-gray-850/50"
                  }`}
                >
                  <span className="font-mono text-[10px] text-gray-450 dark:text-gray-500 bg-gray-50 dark:bg-gray-950 px-1.5 py-0.2 rounded font-bold">{qty}</span>
                  <span className="truncate text-left font-mono">{suffix}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick classification selectors */}
          <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-4 space-y-3">
            <h4 className="font-sans font-bold text-xs text-gray-950 dark:text-white pb-2 border-b border-gray-100 dark:border-gray-800">
              {isAr ? "تصفية الخصائص الأمنية" : "Security & Status Filters"}
            </h4>

            <div className="space-y-1.5 text-xs text-right font-sans">
              {[
                { key: "all", labelAr: "عرض كافة التصنيفات", labelEn: "Show All Contacts" },
                { key: "verified", labelAr: "الحسابات الموثقة فقط", labelEn: "Verified Credentials" },
                { key: "disposable", labelAr: "الحسابات المؤقتة والـ Spam", labelEn: "Disposable / Suspicious" },
                { key: "favorite", labelAr: "قائمة الحسابات المفضلة ⭐", labelEn: "Favorited Addresses ⭐" }
              ].map((filterItem) => (
                <button
                  key={filterItem.key}
                  type="button"
                  onClick={() => setStatusFilter(filterItem.key as any)}
                  className={`w-full text-right px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                    statusFilter === filterItem.key 
                      ? "bg-indigo-500 text-white font-bold shadow-xs" 
                      : "text-gray-650 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850"
                  }`}
                >
                  {isAr ? filterItem.labelAr : filterItem.labelEn}
                </button>
              ))}
            </div>
          </div>

          {/* Advanced Fast Actions toolbox */}
          <div className="bg-indigo-50/25 dark:bg-indigo-950/10 border border-indigo-100 dark:border-indigo-900/30 rounded-2xl p-4 space-y-2.5">
            <h5 className="text-[11.5px] font-sans font-black text-indigo-900 dark:text-indigo-400 flex items-center justify-end gap-1">
              <span>{isAr ? "أدوات التطهير والتنظيم الجماعي" : "Mass Database Cleaners"}</span>
              <Sparkles className="h-3.5 w-3.5 text-amber-500 animate-pulse" />
            </h5>
            <p className="text-[10px] text-gray-500 leading-relaxed font-sans mt-0.5">
              {isAr ? "إدارة سريعة لتسريع فحص قاعدة جهات الاتصال." : "Instant workflows to keep your address metrics optimized."}
            </p>

            <button
              onClick={handleStarAllHighPriority}
              className="w-full text-right text-[10px] text-indigo-700 dark:text-indigo-450 hover:underline font-bold"
            >
              ⭐ {isAr ? "تفضيل جماعي لحسابات الأولوية العالية" : "Favorited all High importance emails"}
            </button>
            <button
              onClick={handleMergeDuplicateContacts}
              className="w-full text-right text-[10px] text-indigo-700 dark:text-indigo-455 hover:underline font-bold block"
            >
              👥 {isAr ? "دقة الفحص ونفي تكرارات العناوين" : "Deduplicate contact records lookup"}
            </button>
          </div>

        </div>

        {/* Right 3/4 col containing workspace, filter bars, search input, and dynamic layouts */}
        <div className="col-span-1 lg:col-span-3 space-y-4" id="emails-layout-workspace">
          
          {/* Main search and layout configuration bar */}
          <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            
            {/* Search Input inline box */}
            <div className="relative flex-1">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <input
                type="text"
                placeholder={isAr ? "البحث بالاسم، السيرفر، الملاحظات، أو اسم الشركة..." : "Search catalog database by domain, company suffix, tag or notes..."}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pr-9 pl-4 py-2 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 text-xs rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 text-right leading-relaxed"
              />
            </div>

            {/* Quick Sorter, Folder, and view togglers */}
            <div className="flex items-center gap-2 flex-wrap font-sans text-xs">
              
              {/* Reset selection Button */}
              {(selectedDomain || selectedPriority || selectedCategory || selectedFolderId || searchQuery || statusFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDomain(null);
                    setSelectedPriority(null);
                    setSelectedCategory(null);
                    setSelectedFolderId(null);
                    setSearchQuery("");
                    setStatusFilter("all");
                  }}
                  className="px-2.5 py-1.8 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg font-bold cursor-pointer transition text-[11px]"
                >
                  {isAr ? "إزالة كافه الفلاتر" : "Reset Layout"}
                </button>
              )}

              {/* Sorting index drop option */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-2.5 py-1.8 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 rounded-lg text-gray-700 dark:text-gray-300 font-bold focus:outline-none"
              >
                <option value="recent">{isAr ? "الأحدث أولاً" : "Sort By Recent"}</option>
                <option value="name">{isAr ? "الترتيب بالاسم" : "Sort By Name"}</option>
                <option value="frequency">{isAr ? "معدل التواصل الفعال" : "Sort By Communication"}</option>
              </select>

              {/* Priority Filter */}
              <select
                value={selectedPriority || ""}
                onChange={(e) => setSelectedPriority((e.target.value as PriorityType) || null)}
                className="px-2.5 py-1.8 bg-gray-50 dark:bg-gray-950 border border-gray-150 dark:border-gray-800 rounded-lg text-gray-700 dark:text-gray-300 font-bold focus:outline-none"
              >
                <option value="">{isAr ? "كل مستويات الهامة" : "All Priorities"}</option>
                <option value="high">{isAr ? "أولوية مرتفعة" : "High Importance"}</option>
                <option value="medium">{isAr ? "أولوية متوسطة" : "Medium Priority"}</option>
                <option value="low">{isAr ? "أولوية منخفضة" : "Low Priority"}</option>
              </select>

              {/* View Layout buttons Grid / spreadsheet */}
              <div className="flex border border-gray-150 dark:border-gray-800 rounded-lg overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={() => setLayoutMode("grid")}
                  className={`p-2 transition cursor-pointer ${layoutMode === "grid" ? "bg-indigo-600 text-white" : "bg-gray-50 dark:bg-gray-950 text-gray-400"}`}
                  title="Card View Deck"
                >
                  <Grid className="h-3.8 w-3.8" />
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode("table")}
                  className={`p-2 transition cursor-pointer ${layoutMode === "table" ? "bg-indigo-600 text-white" : "bg-gray-50 dark:bg-gray-950 text-gray-400"}`}
                  title="List Table view"
                >
                  <List className="h-3.8 w-3.8" />
                </button>
              </div>

              {/* Add email button shortcut */}
              <button
                type="button"
                onClick={onAddEmail}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md shadow-indigo-600/15 cursor-pointer leading-none shrink-0"
              >
                <Plus className="h-3.8 w-3.8" />
                <span>{isAr ? "إضافة اتصال" : "Add Contact"}</span>
              </button>

            </div>

          </div>

          {/* 3. DYNAMIC EMAILS ACCORDING TO SELECTED LAYOUT */}
          {processedEmails.length === 0 ? (
            <div className="py-20 text-center bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-3xl space-y-3">
              <Mail className="h-10 w-10 text-gray-300 mx-auto animate-bounce" />
              <h5 className="font-sans font-extrabold text-sm text-gray-800 dark:text-white">{isAr ? "لم يتم العثور على نتائج للفلترة النشطة" : "No structured emails match your query options"}</h5>
              <p className="text-[11px] text-gray-400 font-sans leading-relaxed">
                {isAr ? "يرجى تعديل خيارات البحث أو تصفية الحسابات البريدية في اللوحة الجانبية." : "Modify your selected domain categorization constraints or search for another prefix."}
              </p>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedDomain(null);
                  setSelectedPriority(null);
                  setStatusFilter("all");
                }}
                className="px-3 py-1.8 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold font-sans rounded-xl transition inline-block cursor-pointer"
              >
                {isAr ? "تصفير الفلترة وإظهار الجميع" : "Reset Search Constraints"}
              </button>
            </div>
          ) : layoutMode === "grid" ? (
            /* Grid layout: utilising the multi-function, safe drag & drop Email Card component */
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5" id="managed-email-cards-grid">
              {processedEmails.map((item) => (
                <EmailCard
                  key={item.id}
                  contact={item}
                  onEdit={onEditEmail}
                  onDelete={onDeleteEmail}
                  onToggleFavorite={onToggleEmailFavorite}
                  onRecordTouch={onRecordEmailTouch}
                  folders={folders}
                  onMoveToFolder={onMoveToFolder}
                />
              ))}
            </div>
          ) : (
            /* Spreadsheet Directory Table list view */
            <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl overflow-hidden shadow-xs" id="managed-emails-table-canvas">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs" style={{ direction: isAr ? 'rtl' : 'ltr' }}>
                  <thead className="bg-gray-50/50 dark:bg-gray-950 text-[10px] text-gray-450 dark:text-gray-400 uppercase tracking-wider border-b border-gray-100 dark:border-gray-850 font-sans">
                    <tr>
                      <th className="px-5 py-3.5 font-black">{isAr ? "جهة الاتصال" : "Authorized User"}</th>
                      <th className="px-5 py-3.5 font-black">{isAr ? "النطاق ومزود الخدمة" : "Email Domain / Server"}</th>
                      <th className="px-5 py-3.5 font-black">{isAr ? "الأهمية والأولوية" : "Priority"}</th>
                      <th className="px-5 py-3.5 font-black">{isAr ? "التفاعل الدائم" : "Count Metrics"}</th>
                      <th className="px-5 py-3.5 font-black">{isAr ? "آخر تواصل" : "Last Touch"}</th>
                      <th className="px-5 py-3.5 font-black text-center">{isAr ? "أدوات تحكم" : "Actions"}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-850 font-sans">
                    {processedEmails.map((item) => {
                      const priorityColor = 
                        item.priority === PriorityType.HIGH ? "text-red-600 bg-red-500/10" :
                        item.priority === PriorityType.MEDIUM ? "text-amber-600 bg-amber-500/10" : "text-gray-500 bg-gray-500/10";
                      
                      return (
                        <tr key={item.id} className="hover:bg-gray-50/30 dark:hover:bg-gray-850/20 transition-all">
                          {/* Name and Email address */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2.5">
                              <div className="p-1.8 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-500 rounded-lg shrink-0">
                                <Mail className="h-3.8 w-3.8" />
                              </div>
                              <div className="min-w-0 text-right">
                                <div className="flex items-center gap-1">
                                  <span className="font-extrabold text-sm text-gray-900 dark:text-white truncate">{item.name || "مجهول الاسم"}</span>
                                  {item.verified && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                                  {item.isDisposable && <Shield className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                                </div>
                                <span className="text-[10px] font-mono text-gray-400 block mt-0.5 truncate">{item.email}</span>
                              </div>
                            </div>
                          </td>

                          {/* Domain Details */}
                          <td className="px-5 py-4 font-mono text-[10px] text-gray-700 dark:text-gray-300">
                            <span className="bg-gray-50 dark:bg-gray-950 px-2 py-1 rounded border border-gray-150 dark:border-gray-850 block w-fit truncate">
                              {item.domain || item.email.split("@")[1]}
                            </span>
                            {item.company && <span className="text-[9px] text-gray-400 font-sans block mt-1">{item.company}</span>}
                          </td>

                          {/* Priority Pill */}
                          <td className="px-5 py-4">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${priorityColor}`}>
                              {item.priority}
                            </span>
                          </td>

                          {/* Contact communication score */}
                          <td className="px-5 py-4">
                            <div className="text-right">
                              <span className="font-mono text-xs font-black text-gray-900 dark:text-white">{item.communicationCount || 0}</span>
                              <span className="text-[9px] text-gray-400 block">{isAr ? "اتصال" : "interactions"}</span>
                            </div>
                          </td>

                          {/* Last Contacted date */}
                          <td className="px-5 py-4 text-xs text-gray-500 dark:text-gray-400">
                            {item.lastContacted ? (
                              new Date(item.lastContacted).toLocaleDateString(isAr ? "ar" : "en-US", { month: "short", day: "numeric" })
                            ) : (
                              <span className="text-[10px] text-gray-400 italic">{isAr ? "لم يتصل بعد" : "Standby"}</span>
                            )}
                          </td>

                          {/* Quick Tool Control Buttons */}
                          <td className="px-5 py-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Register click */}
                              <button
                                onClick={() => onRecordEmailTouch(item.id)}
                                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 text-indigo-500 rounded-lg transition"
                                title={isAr ? "تسجيل تواصل" : "Insert Communication Log"}
                              >
                                <PhoneCall className="h-3.5 w-3.5" />
                              </button>

                              {/* Star Toggle */}
                              <button
                                onClick={() => onToggleEmailFavorite(item)}
                                className={`p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition ${item.favorite ? "text-amber-500" : "text-gray-400"}`}
                              >
                                <Star className={`h-3.8 w-3.8 ${item.favorite ? "fill-amber-500 text-amber-500" : ""}`} />
                              </button>

                              {/* Edit details */}
                              <button
                                onClick={() => onEditEmail(item)}
                                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 rounded-lg transition"
                              >
                                <Edit className="h-3.5 w-3.5" />
                              </button>

                              {/* Delete */}
                              <button
                                onClick={() => onDeleteEmail(item.id)}
                                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-800 text-rose-500 rounded-lg transition"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>

      </div>
      </>
      )}

    </div>
  );
}
