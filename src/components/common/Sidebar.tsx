/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Bookmark, EmailContact, Folder, Tag, CategoryType } from "../../types";
import { SupabaseWorkspaceState } from "../../hooks/useWorkspace";
import { useLanguage } from "../../contexts/LanguageContext";
import {
  FolderIcon,
  Plus,
  Star,
  AlertTriangle,
  Trash2,
  BarChart3,
  Settings as SettingsIcon,
  LayoutDashboard,
  ShieldX,
  Network,
  Zap,
  Link2,
  Mail,
  KeyRound,
  Database,
  Workflow,
  Palette,
  Code2,
  BookMarked
} from "lucide-react";

function resolveTagHex(color?: string): string {
  if (!color) return "#6366f1";
  const trimmed = color.trim();
  if (/^#[0-9a-f]{3,8}$/i.test(trimmed)) return trimmed;
  if (trimmed.includes("emerald")) return "#10b981";
  if (trimmed.includes("rose")) return "#f43f5e";
  if (trimmed.includes("amber")) return "#f59e0b";
  if (trimmed.includes("purple")) return "#a855f7";
  if (trimmed.includes("blue")) return "#3b82f6";
  return "#6366f1";
}

interface SidebarProps {
  activeSection: string;
  setActiveSection: (sec: string) => void;
  folders: Folder[];
  tags: Tag[];
  bookmarks?: Bookmark[];
  emails?: EmailContact[];
  onAddFolder: () => void;
  onDeleteFolder?: (id: string) => void;
  onAddTag: () => void;
  onDeleteTag?: (id: string) => void;
  selectedFolderId: string | null;
  setSelectedFolderId: (id: string | null) => void;
  selectedCategory: CategoryType | null;
  setSelectedCategory: (cat: CategoryType | null) => void;
  selectedTag: string | null;
  setSelectedTag: (tag: string | null) => void;
  smartFilter: string | null;
  setSmartFilter: (filter: string | null) => void;
  brokenCount: number;
  disposableCount: number;
  supabaseState?: SupabaseWorkspaceState;
  onMoveToFolder?: (itemId: string, itemType: "bookmark" | "email", folderId: string | null) => void;
}

export function Sidebar({
  activeSection,
  setActiveSection,
  folders,
  tags,
  bookmarks = [],
  emails = [],
  onAddFolder,
  onDeleteFolder,
  onAddTag,
  onDeleteTag,
  selectedFolderId,
  setSelectedFolderId,
  selectedCategory,
  setSelectedCategory,
  selectedTag,
  setSelectedTag,
  smartFilter,
  setSmartFilter,
  brokenCount,
  disposableCount,
  supabaseState,
  onMoveToFolder
}: SidebarProps) {
  const { t, language } = useLanguage();
  const isAr = language === "ar";
  const [dragOverFolderId, setDragOverFolderId] = React.useState<string | null>(null);

  const handleSectionClick = (sec: string) => {
    setActiveSection(sec);
    setSelectedFolderId(null);
    setSelectedCategory(null);
    setSelectedTag(null);
    setSmartFilter(null);
  };

  const handleCategoryClick = (cat: CategoryType) => {
    setActiveSection("dashboard");
    setSelectedCategory(selectedCategory === cat ? null : cat);
    setSelectedFolderId(null);
    setSelectedTag(null);
    setSmartFilter(null);
  };

  const handleFolderClick = (folder: Folder) => {
    const isDeselecting = selectedFolderId === folder.id;
    const nextId = isDeselecting ? null : folder.id;
    setSelectedFolderId(nextId);
    setSelectedCategory(null);
    setSelectedTag(null);
    setSmartFilter(null);

    if (!isDeselecting) {
      if (folder.type === "bookmark") {
        setActiveSection("bookmarks");
      } else if (folder.type === "email") {
        setActiveSection("emails");
      } else {
        setActiveSection("dashboard");
      }
    }
  };

  const handleTagClick = (tagName: string) => {
    setActiveSection("dashboard");
    setSelectedTag(selectedTag === tagName ? null : tagName);
    setSelectedFolderId(null);
    setSelectedCategory(null);
    setSmartFilter(null);
  };

  const handleSmartFilterClick = (filter: string) => {
    setActiveSection("dashboard");
    setSmartFilter(smartFilter === filter ? null : filter);
    setSelectedFolderId(null);
    setSelectedCategory(null);
    setSelectedTag(null);
  };

  const getScopedFolderCount = (folder: Folder): number => {
    if (folder.type === "bookmark") {
      return bookmarks.filter((b) => b.folderId === folder.id).length;
    }
    if (folder.type === "email") {
      return emails.filter((e) => e.folderId === folder.id).length;
    }
    return (
      bookmarks.filter((b) => b.folderId === folder.id).length +
      emails.filter((e) => e.folderId === folder.id).length
    );
  };

  return (
    <aside
      id="main_app_sidebar"
      className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col justify-between shrink-0 h-[calc(100vh-6rem)] overflow-y-auto"
    >
      <div className="p-4 space-y-6" id="sidebar_scrolling_box">
        {/* SECTION NAVIGATION MAP */}
        <div className="space-y-1" id="nav_group">
          <button
            id="sidebar_btn_dashboard"
            type="button"
            onClick={() => handleSectionClick("dashboard")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "dashboard" && !selectedCategory && !selectedFolderId && !smartFilter
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span>{t("dashboard")}</span>
          </button>

          <button
            id="sidebar_btn_bookmarks_list"
            type="button"
            onClick={() => handleSectionClick("bookmarks")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "bookmarks"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <BookMarked className="h-4 w-4 text-indigo-500 shrink-0" />
            <span>{isAr ? "المواقع والروابط المحفوظة" : "Saved Websites"}</span>
          </button>

          <button
            id="sidebar_btn_register_bookmark"
            type="button"
            onClick={() => handleSectionClick("register_bookmark")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "register_bookmark"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/15"
                : "text-indigo-600 dark:text-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/20 hover:bg-indigo-100/60 border border-indigo-100 dark:border-indigo-900/40"
            }`}
          >
            <Link2 className="h-4 w-4 shrink-0" />
            <span>{isAr ? "سجل رابط جديد 📥" : "Register Link 📥"}</span>
          </button>

          <button
            id="sidebar_btn_emails_manager"
            type="button"
            onClick={() => handleSectionClick("emails")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "emails"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/15"
                : "text-emerald-600 dark:text-emerald-400 bg-emerald-50/60 dark:bg-emerald-950/20 hover:bg-emerald-100/60 border border-emerald-100 dark:border-emerald-900/40"
            }`}
          >
            <Mail className="h-4 w-4 shrink-0" />
            <span>{isAr ? "الإيميلات وحسابات الخدمة 📧" : "Service Emails & SSO 📧"}</span>
          </button>

          <button
            id="sidebar_btn_tokens"
            type="button"
            onClick={() => handleSectionClick("tokens")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "tokens"
                ? "bg-amber-600 text-white shadow-md shadow-amber-500/15"
                : "text-amber-700 dark:text-amber-400 bg-amber-50/60 dark:bg-amber-950/20 hover:bg-amber-100/60 border border-amber-200/70 dark:border-amber-900/40"
            }`}
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            <span>{isAr ? "سجل التوكينات ومفاتيح API 🔑" : "Tokens & API Keys 🔑"}</span>
          </button>

          <button
            id="sidebar_btn_supabase_explorer"
            type="button"
            onClick={() => handleSectionClick("supabase_explorer")}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "supabase_explorer"
                ? "bg-teal-600 text-white shadow-md shadow-teal-500/20"
                : "text-teal-700 dark:text-teal-300 bg-teal-50/80 dark:bg-teal-950/30 hover:bg-teal-100/70 border border-teal-200 dark:border-teal-900/50"
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Database className="h-4 w-4 shrink-0" />
              <span className="truncate">{isAr ? "بيانات سبيس (Supabase)" : "Supabase Explorer"}</span>
            </span>
            <span
              className={`h-2 w-2 rounded-full shrink-0 ${
                supabaseState?.connected ? "bg-emerald-400 animate-pulse" : "bg-amber-400"
              }`}
            />
          </button>

          <button
            id="sidebar_btn_data_hub"
            type="button"
            onClick={() => handleSectionClick("data_hub")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "data_hub"
                ? "bg-teal-600 text-white shadow-md shadow-teal-500/15"
                : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
            }`}
          >
            <Database className="h-4 w-4 text-teal-600 shrink-0" />
            <span>{isAr ? "مركز التصدير و Google Drive" : "Data Hub & Drive"}</span>
          </button>

          <button
            id="sidebar_btn_code_studio"
            type="button"
            onClick={() => handleSectionClick("code_studio")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "code_studio"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                : "text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/25 hover:bg-indigo-100/70 border border-indigo-200/70 dark:border-indigo-900/40"
            }`}
          >
            <Code2 className="h-4 w-4 shrink-0" />
            <span>{isAr ? "كود البرنامج والبرومبتات 💻" : "Code & Prompts Studio 💻"}</span>
          </button>

          <button
            id="sidebar_btn_prompts"
            type="button"
            onClick={() => handleSectionClick("prompts")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "prompts"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900"
                : "text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-gray-800"
            }`}
          >
            <Star className="h-4 w-4 text-indigo-500 shrink-0" />
            <span>{isAr ? "بنك وقوالب البرومبات" : "AI Prompts Hub"}</span>
          </button>

          <button
            id="sidebar_btn_n8n"
            type="button"
            onClick={() => handleSectionClick("n8n")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "n8n"
                ? "bg-rose-600 text-white shadow-md shadow-rose-500/15"
                : "text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/25 hover:bg-rose-100/70 border border-rose-200/70 dark:border-rose-900/40"
            }`}
          >
            <Workflow className="h-4 w-4 shrink-0" />
            <span>{isAr ? "أتمتة وربط n8n Workflows ⚡" : "n8n Workflows Bridge ⚡"}</span>
          </button>

          <button
            id="sidebar_btn_appearance"
            type="button"
            onClick={() => handleSectionClick("appearance")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "appearance"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/15"
                : "text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/25 hover:bg-indigo-100/70 border border-indigo-200/70 dark:border-indigo-900/40"
            }`}
          >
            <Palette className="h-4 w-4 shrink-0" />
            <span>{isAr ? "ألوان المشروع وراحة العين 🎨" : "Colors & Eye Comfort 🎨"}</span>
          </button>

          <button
            id="sidebar_btn_analytics"
            type="button"
            onClick={() => handleSectionClick("analytics")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "analytics"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <BarChart3 className="h-4 w-4 shrink-0" />
            <span>{t("analytics")}</span>
          </button>

          <button
            id="sidebar_btn_settings"
            type="button"
            onClick={() => handleSectionClick("settings")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "settings"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <SettingsIcon className="h-4 w-4 shrink-0" />
            <span>{t("settings")}</span>
          </button>

          <button
            id="sidebar_btn_network"
            type="button"
            onClick={() => handleSectionClick("network")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "network"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <Network className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>{isAr ? "مراقبة الشبكة والتخزين 📊" : "Network & Storage 📊"}</span>
          </button>

          <button
            id="sidebar_btn_deployment"
            type="button"
            onClick={() => handleSectionClick("deployment")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "deployment"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-900"
                : "text-indigo-600/90 dark:text-indigo-400/90 bg-indigo-50/30 dark:bg-indigo-950/10 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/20"
            }`}
          >
            <Zap className="h-4 w-4 text-amber-500 animate-pulse shrink-0" />
            <span className="font-sans font-semibold">{isAr ? "النشر والترقية المجانية 🚀" : "Free Hosting & SaaS 🚀"}</span>
          </button>

          <button
            id="sidebar_btn_trash"
            type="button"
            onClick={() => handleSectionClick("trash")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "trash"
                ? "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white"
                : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            <div className="flex items-center gap-3">
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>{t("trash")}</span>
            </div>
          </button>
        </div>

        {/* DIAGNOSTIC / SMART INSIGHT FILTERS */}
        <div className="space-y-2" id="smart_filters_group">
          <h4 className="px-3 text-[10px] font-bold tracking-wider text-gray-400 dark:text-gray-500 uppercase font-sans">
            {isAr ? "تصفية سريعة / ذكية" : "Smart Filters"}
          </h4>
          <div className="space-y-0.5" id="smart_filters_list">
            <button
              id="sidebar_btn_favs"
              type="button"
              onClick={() => handleSmartFilterClick("favorites")}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-sans transition cursor-pointer select-none ${
                smartFilter === "favorites"
                  ? "bg-amber-50 dark:bg-amber-950/25 text-amber-700 dark:text-amber-400 font-bold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              <Star className={`h-4 w-4 ${smartFilter === "favorites" ? "fill-amber-500 text-amber-500" : ""}`} />
              <span className="font-medium">{t("favorites")}</span>
            </button>

            <button
              id="sidebar_btn_broken"
              type="button"
              onClick={() => handleSmartFilterClick("broken")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-sans transition cursor-pointer select-none ${
                smartFilter === "broken"
                  ? "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 font-bold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-rose-500" />
                <span className="font-medium">{t("brokenLinks")}</span>
              </div>
              {brokenCount > 0 && (
                <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 rounded-md">
                  {brokenCount}
                </span>
              )}
            </button>

            <button
              id="sidebar_btn_disposable"
              type="button"
              onClick={() => handleSmartFilterClick("disposable")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-sans transition cursor-pointer select-none ${
                smartFilter === "disposable"
                  ? "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 font-bold"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <ShieldX className="h-4 w-4 text-amber-500" />
                <span className="font-medium">{t("disposableEmails")}</span>
              </div>
              {disposableCount > 0 && (
                <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 rounded-md">
                  {disposableCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* WORKSPACE CLASSIFICATIONS */}
        <div className="space-y-2" id="categories_group">
          <h4 className="px-3 text-[10px] font-bold tracking-wider text-gray-400 dark:text-gray-500 uppercase font-sans">
            {isAr ? "التصنيفات الرئيسية" : "Main Categories"}
          </h4>
          <div className="space-y-0.5" id="categories_list">
            {Object.values(CategoryType).map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  id={`sidebar_cat_${cat}`}
                  type="button"
                  onClick={() => handleCategoryClick(cat)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-sans transition cursor-pointer select-none ${
                    isActive
                      ? "bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 font-bold"
                      : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      cat === CategoryType.WORK
                        ? "bg-blue-500"
                        : cat === CategoryType.TECH
                        ? "bg-purple-500"
                        : cat === CategoryType.STUDY
                        ? "bg-emerald-500"
                        : cat === CategoryType.ENTERTAINMENT
                        ? "bg-pink-500"
                        : "bg-gray-400"
                    }`}
                  />
                  <span className="truncate">{t(`categories.${cat}`)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SYSTEM USER-DEFINED FOLDERS WITH STRICT TYPE & TRUE SCOPED COUNTS */}
        <div className="space-y-2" id="folders_group">
          <div className="flex items-center justify-between px-3" id="folders_meta">
            <h4 className="text-[10px] font-bold tracking-wider text-gray-400 dark:text-gray-500 uppercase font-sans">
              {t("folders")} ({folders.length})
            </h4>
            <button
              id="sidebar_btn_add_folder"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddFolder();
              }}
              className="p-1 rounded text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-indigo-600 transition cursor-pointer"
              title={t("addFolder")}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-1 pl-1 rtl:pl-0 rtl:pr-1 max-h-52 overflow-y-auto" id="folders_list">
            {folders.length === 0 ? (
              <p className="text-[10px] text-gray-400 dark:text-gray-500 italic px-3">{t("noFolder")}</p>
            ) : (
              folders.map((folder) => {
                const isSel = selectedFolderId === folder.id;
                const isDragHovered = dragOverFolderId === folder.id;
                const scopedCount = getScopedFolderCount(folder);
                const typeBadge =
                  folder.type === "bookmark"
                    ? isAr
                      ? "روابط"
                      : "Links"
                    : folder.type === "email"
                    ? isAr
                      ? "إيميلات"
                      : "Emails"
                    : isAr
                    ? "مشترك"
                    : "All";
                return (
                  <div
                    key={folder.id}
                    className={`group flex items-center justify-between gap-1 px-2 py-1.5 rounded-lg text-xs font-sans transition-all border ${
                      isSel
                        ? "bg-indigo-50 dark:bg-indigo-950/35 text-indigo-700 dark:text-indigo-300 font-bold border-indigo-200 dark:border-indigo-900"
                        : isDragHovered
                        ? "bg-indigo-100/70 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border-indigo-500 font-bold"
                        : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800 border-transparent"
                    }`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverFolderId(folder.id);
                    }}
                    onDragLeave={() => setDragOverFolderId(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverFolderId(null);
                      try {
                        const raw = e.dataTransfer.getData("text/plain");
                        if (raw) {
                          const { id, type } = JSON.parse(raw);
                          if (
                            (type === "bookmark" && folder.type === "bookmark") ||
                            (type === "email" && folder.type === "email") ||
                            folder.type === "all"
                          ) {
                            onMoveToFolder?.(id, type, folder.id);
                          }
                        }
                      } catch (err) {
                        console.error("Sidebar Drop Parse Error", err);
                      }
                    }}
                  >
                    <button
                      id={`sidebar_folder_${folder.id}`}
                      type="button"
                      onClick={() => handleFolderClick(folder)}
                      className="flex-1 flex items-center gap-2 min-w-0 text-right cursor-pointer"
                    >
                      <FolderIcon
                        className={`h-3.5 w-3.5 shrink-0 ${
                          isDragHovered ? "text-indigo-500 animate-bounce" : "text-gray-400"
                        }`}
                      />
                      <span className="truncate">{folder.name}</span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[9px] font-bold text-gray-500 dark:text-gray-400">
                        {typeBadge}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-mono font-bold ${
                          scopedCount === 0
                            ? "bg-gray-100 dark:bg-gray-800 text-gray-400"
                            : "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300"
                        }`}
                        title={
                          scopedCount === 0
                            ? isAr
                              ? "مجلد فارغ"
                              : "Empty folder"
                            : `${scopedCount}`
                        }
                      >
                        {scopedCount}
                      </span>
                      {onDeleteFolder && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteFolder(folder.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-gray-400 hover:text-rose-500 transition cursor-pointer"
                          title={isAr ? "حذف المجلد" : "Delete folder"}
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* COLORED TAG CONTROL CLUSTERS */}
        <div className="space-y-2" id="tags_group">
          <div className="flex items-center justify-between px-3" id="tags_meta">
            <h4 className="text-[10px] font-bold tracking-wider text-gray-400 dark:text-gray-500 uppercase font-sans">
              {t("tags")}
            </h4>
            <button
              id="sidebar_btn_add_tag"
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddTag();
              }}
              className="p-1 rounded text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-indigo-600 transition cursor-pointer"
              title={t("addTag")}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 px-3 max-h-32 overflow-y-auto" id="tags_list">
            {tags.length === 0 ? (
              <p className="text-[10px] text-gray-400 dark:text-gray-500 italic py-1">{t("noFolder")}</p>
            ) : (
              tags.map((tag) => {
                const isSel = selectedTag === tag.name;
                const hex = resolveTagHex(tag.color);
                return (
                  <div
                    key={tag.id}
                    className="inline-flex items-center rounded-full shadow-sm"
                    style={{
                      backgroundColor: isSel ? hex : `${hex}20`,
                      border: `1px solid ${hex}55`,
                      color: isSel ? "#ffffff" : hex
                    }}
                  >
                    <button
                      id={`sidebar_tag_${tag.id}`}
                      type="button"
                      onClick={() => handleTagClick(tag.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-mono leading-none font-bold select-none cursor-pointer"
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${isSel ? "bg-white" : ""}`}
                        style={{ backgroundColor: isSel ? undefined : hex }}
                      />
                      <span>{tag.name}</span>
                    </button>
                    {onDeleteTag && (
                      <button
                        type="button"
                        onClick={() => onDeleteTag(tag.id)}
                        className="pr-1.5 pl-1 text-[10px] opacity-65 hover:opacity-100 cursor-pointer"
                        title={isAr ? "حذف الوسم" : "Delete tag"}
                      >
                        ×
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Footer Branding Credit */}
      <div
        className="p-4 border-t border-gray-100 dark:border-gray-800 text-[10px] text-gray-400 font-mono text-center select-none"
        id="sidebar_credits"
      >
        v{(import.meta as any).env?.VITE_APP_VERSION || "1.0.0"} | Offline Secured
      </div>
    </aside>
  );
}
