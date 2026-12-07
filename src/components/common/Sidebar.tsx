/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Folder, Tag, CategoryType } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { 
  FolderIcon, FolderPlus, Tag as TagIcon, Plus, Star, AlertTriangle, 
  Trash2, BarChart3, Settings as SettingsIcon, LayoutDashboard, ShieldX, CheckSquare, Network, Zap,
  Link2, Mail, KeyRound, Database, Workflow, Palette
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
  onAddFolder: () => void;
  onAddTag: () => void;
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
  onMoveToFolder?: (itemId: string, itemType: "bookmark" | "email", folderId: string | null) => void;
}

export function Sidebar({
  activeSection,
  setActiveSection,
  folders,
  tags,
  onAddFolder,
  onAddTag,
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
  onMoveToFolder
}: SidebarProps) {
  const { t, language } = useLanguage();
  const [dragOverFolderId, setDragOverFolderId] = React.useState<string | null>(null);

  const handleSectionClick = (sec: string) => {
    setActiveSection(sec);
    // Reset filtration states.
    setSelectedFolderId(null);
    setSelectedCategory(null);
    setSelectedTag(null);
    setSmartFilter(null);
  };

  const handleCategoryClick = (cat: CategoryType) => {
    setActiveSection("dashboard");
    setSelectedCategory(selectedCategory === cat ? null : cat);
    // Overwrite others
    setSelectedFolderId(null);
    setSelectedTag(null);
    setSmartFilter(null);
  };

  const handleFolderClick = (fid: string) => {
    setActiveSection("dashboard");
    setSelectedFolderId(selectedFolderId === fid ? null : fid);
    // Overwrite others
    setSelectedCategory(null);
    setSelectedTag(null);
    setSmartFilter(null);
  };

  const handleTagClick = (tagName: string) => {
    setActiveSection("dashboard");
    setSelectedTag(selectedTag === tagName ? null : tagName);
    // Overwrite others
    setSelectedFolderId(null);
    setSelectedCategory(null);
    setSmartFilter(null);
  };

  const handleSmartFilterClick = (filter: string) => {
    setActiveSection("dashboard");
    setSmartFilter(smartFilter === filter ? null : filter);
    // Overwrite others
    setSelectedFolderId(null);
    setSelectedCategory(null);
    setSelectedTag(null);
  };

  return (
    <aside
      id="main_app_sidebar"
      className="w-64 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-800 flex flex-col justify-between shrink-0 h-[calc(100vh-4rem)] overflow-y-auto"
    >
      <div className="p-4 space-y-6" id="sidebar_scrolling_box">
        
        {/* SECTION NAVIGATION MAP */}
        <div className="space-y-1" id="nav_group">
          <button
            id="sidebar_btn_dashboard"
            onClick={() => handleSectionClick("dashboard")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "dashboard" && !selectedCategory && !selectedFolderId && !smartFilter
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-950"
                : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850 hover:text-gray-920"
            }`}
          >
            <LayoutDashboard className="h-4.5 w-4.5" />
            <span>{t("dashboard")}</span>
          </button>

          <button
            id="sidebar_btn_register_bookmark"
            onClick={() => handleSectionClick("register_bookmark")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "register_bookmark"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/15"
                : "text-indigo-600 dark:text-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/20 hover:bg-indigo-100/40 border border-indigo-100/50 dark:border-indigo-950/30"
            }`}
          >
            <Link2 className="h-4 w-4 text-indigo-500 shrink-0" />
            <span>{language === "ar" ? "سجل رابط جديد 📥" : "Register Link 📥"}</span>
          </button>

          <button
            id="sidebar_btn_emails_manager"
            onClick={() => handleSectionClick("emails")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "emails"
                ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/15"
                : "text-emerald-600 dark:text-emerald-450 bg-emerald-50/50 dark:bg-emerald-950/20 hover:bg-emerald-100/40 border border-emerald-100/50 dark:border-emerald-950/30"
            }`}
          >
            <Mail className="h-4 w-4 text-emerald-500 shrink-0" />
            <span>{language === "ar" ? "الإيميلات وحسابات الخدمة 📧" : "Service Emails & SSO 📧"}</span>
          </button>

          <button
            id="sidebar_btn_tokens"
            onClick={() => handleSectionClick("tokens")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "tokens"
                ? "bg-amber-600 text-white shadow-md shadow-amber-500/15"
                : "text-amber-700 dark:text-amber-400 bg-amber-50/60 dark:bg-amber-950/20 hover:bg-amber-100/60 border border-amber-200/60 dark:border-amber-950/30"
            }`}
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            <span>{language === "ar" ? "سجل التوكينات ومفاتيح API 🔑" : "Tokens & API Keys 🔑"}</span>
          </button>

          <button
            id="sidebar_btn_data_hub"
            onClick={() => handleSectionClick("data_hub")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "data_hub"
                ? "bg-teal-600 text-white shadow-md shadow-teal-500/15"
                : "text-teal-700 dark:text-teal-300 bg-teal-50/70 dark:bg-teal-950/25 hover:bg-teal-100/70 border border-teal-200/70 dark:border-teal-950/40"
            }`}
          >
            <Database className="h-4 w-4 shrink-0" />
            <span>{language === "ar" ? "قاعدة البيانات و Supabase و Drive 🗄️" : "Database, Export & Drive 🗄️"}</span>
          </button>

          <button
            id="sidebar_btn_n8n"
            onClick={() => handleSectionClick("n8n")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "n8n"
                ? "bg-rose-600 text-white shadow-md shadow-rose-500/15"
                : "text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/25 hover:bg-rose-100/70 border border-rose-200/70 dark:border-rose-950/40"
            }`}
          >
            <Workflow className="h-4 w-4 shrink-0" />
            <span>{language === "ar" ? "أتمتة وربط n8n Workflows ⚡" : "n8n Workflows Bridge ⚡"}</span>
          </button>

          <button
            id="sidebar_btn_appearance"
            onClick={() => handleSectionClick("appearance")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-black transition cursor-pointer select-none ${
              activeSection === "appearance"
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/15"
                : "text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/25 hover:bg-indigo-100/70 border border-indigo-200/70 dark:border-indigo-950/40"
            }`}
          >
            <Palette className="h-4 w-4 shrink-0" />
            <span>{language === "ar" ? "ألوان المشروع وراحة العين 🎨" : "Colors & Eye Comfort 🎨"}</span>
          </button>

          <button
            id="sidebar_btn_analytics"
            onClick={() => handleSectionClick("analytics")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "analytics"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-950"
                : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850 hover:text-gray-920"
            }`}
          >
            <BarChart3 className="h-4.5 w-4.5" />
            <span>{t("analytics")}</span>
          </button>

          <button
            id="sidebar_btn_settings"
            onClick={() => handleSectionClick("settings")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "settings"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-950"
                : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850 hover:text-gray-920"
            }`}
          >
            <SettingsIcon className="h-4.5 w-4.5" />
            <span>{t("settings")}</span>
          </button>

          <button
            id="sidebar_btn_prompts"
            onClick={() => handleSectionClick("prompts")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "prompts"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-950"
                : "text-indigo-550/80 dark:text-indigo-400 hover:bg-indigo-50/50 dark:hover:bg-gray-850"
            }`}
          >
            <Star className="h-4.5 w-4.5 text-indigo-500 fill-indigo-550/20" />
            <span>{language === "ar" ? "بنك وقوالب البرومبات" : "AI Prompts Hub"}</span>
          </button>

          <button
            id="sidebar_btn_network"
            onClick={() => handleSectionClick("network")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "network"
                ? "bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-950"
                : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850 hover:text-gray-920"
            }`}
          >
            <Network className="h-4.5 w-4.5 text-indigo-650" />
            <span>{language === "ar" ? "مراقبة الشبكة والتخزين 📊" : "Network & Storage 📊"}</span>
          </button>

          <button
            id="sidebar_btn_deployment"
            onClick={() => handleSectionClick("deployment")}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "deployment"
                ? "bg-indigo-55 bg-indigo-50 dark:bg-indigo-955/20 text-indigo-700 dark:text-indigo-400 border border-indigo-100/50 dark:border-indigo-950"
                : "text-indigo-550/90 dark:text-indigo-400/90 bg-indigo-50/20 dark:bg-indigo-950/10 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/20"
            }`}
          >
            <Zap className="h-4.5 w-4.5 text-amber-500 animate-pulse" />
            <span className="font-sans font-semibold">{language === "ar" ? "النشر والترقية المجانية 🚀" : "Free Hosting & SaaS 🚀"}</span>
          </button>

          <button
            id="sidebar_btn_trash"
            onClick={() => handleSectionClick("trash")}
            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-sans font-bold transition cursor-pointer select-none ${
              activeSection === "trash"
                ? "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white"
                : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850 hover:text-gray-920"
            }`}
          >
            <div className="flex items-center gap-3">
              <Trash2 className="h-4.5 w-4.5" />
              <span>{t("trash")}</span>
            </div>
          </button>
        </div>

        {/* DIAGNOSTIC / SMART INSIGHT FILTERS */}
        <div className="space-y-2" id="smart_filters_group">
          <h4 className="px-3 text-[10px] font-bold tracking-wider text-gray-400 dark:text-gray-500 uppercase font-sans">
            تصفية سريعة / ذكية
          </h4>
          <div className="space-y-0.5" id="smart_filters_list">
            {/* Star Favorites */}
            <button
              id="sidebar_btn_favs"
              onClick={() => handleSmartFilterClick("favorites")}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-sans transition cursor-pointer select-none ${
                smartFilter === "favorites"
                  ? "bg-amber-50 dark:bg-amber-950/25 text-amber-700 dark:text-amber-400"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850"
              }`}
            >
              <Star className={`h-4 w-4 ${smartFilter === "favorites" ? "fill-amber-500 text-amber-500" : ""}`} />
              <span className="font-medium">{t("favorites")}</span>
            </button>

            {/* Broken Links */}
            <button
              id="sidebar_btn_broken"
              onClick={() => handleSmartFilterClick("broken")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-sans transition cursor-pointer select-none ${
                smartFilter === "broken"
                  ? "bg-rose-50 dark:bg-rose-955/25 text-rose-700 dark:text-rose-455"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850"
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

            {/* Disposable Emails */}
            <button
              id="sidebar_btn_disposable"
              onClick={() => handleSmartFilterClick("disposable")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-sans transition cursor-pointer select-none ${
                smartFilter === "disposable"
                  ? "bg-amber-50 dark:bg-amber-955/25 text-amber-700 dark:text-amber-400"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <ShieldX className="h-4 w-4 text-amber-500" />
                <span className="font-medium">{t("disposableEmails")}</span>
              </div>
              {disposableCount > 0 && (
                <span className="px-1.5 py-0.5 text-[9px] font-mono font-bold bg-amber-100 dark:bg-amber-955/60 text-amber-700 dark:text-amber-450 rounded-md">
                  {disposableCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* WORKSPACE CLASSIFICATIONS */}
        <div className="space-y-2" id="categories_group">
          <h4 className="px-3 text-[10px] font-bold tracking-wider text-gray-400 dark:text-gray-500 uppercase font-sans">
            التصنيفات الرئيسية
          </h4>
          <div className="space-y-0.5" id="categories_list">
            {Object.values(CategoryType).map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  id={`sidebar_cat_${cat}`}
                  onClick={() => handleCategoryClick(cat)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-sans transition cursor-pointer select-none ${
                    isActive
                      ? "bg-indigo-50 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-400 font-bold"
                      : "text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${
                    cat === CategoryType.WORK ? "bg-blue-500" :
                    cat === CategoryType.TECH ? "bg-purple-500" :
                    cat === CategoryType.STUDY ? "bg-emerald-500" :
                    cat === CategoryType.ENTERTAINMENT ? "bg-pink-500" : "bg-gray-400"
                  }`} />
                  <span className="truncate">{t(`categories.${cat}`)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* SYSTEM USER-DEFINED FOLDERS */}
        <div className="space-y-2" id="folders_group">
          <div className="flex items-center justify-between px-3" id="folders_meta">
            <h4 className="text-[10px] font-bold tracking-wider text-gray-400 dark:text-gray-500 uppercase font-sans">
              {t("folders")}
            </h4>
            <button
              id="sidebar_btn_add_folder"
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

          <div className="space-y-0.5 pl-2 rtl:pl-0 rtl:pr-2 max-h-40 overflow-y-auto" id="folders_list">
            {folders.length === 0 ? (
              <p className="text-[10px] text-gray-400 dark:text-gray-500 italic px-3">{t("noFolder")}</p>
            ) : (
              folders.map((folder) => {
                const isSel = selectedFolderId === folder.id;
                const isDragIconHovered = dragOverFolderId === folder.id;
                return (
                  <button
                    key={folder.id}
                    id={`sidebar_folder_${folder.id}`}
                    onClick={() => handleFolderClick(folder.id)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverFolderId(folder.id);
                    }}
                    onDragLeave={() => {
                      setDragOverFolderId(null);
                    }}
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
                            if (onMoveToFolder) {
                              onMoveToFolder(id, type, folder.id);
                            }
                          }
                        }
                      } catch (err) {
                        console.error("Sidebar Drop Parse Error", err);
                      }
                    }}
                    className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-sans transition-all duration-150 cursor-pointer select-none border-2 ${
                      isSel
                        ? "bg-indigo-50 dark:bg-indigo-950/25 text-indigo-700 dark:text-indigo-400 font-semibold border-transparent"
                        : isDragIconHovered
                        ? "bg-indigo-100/60 dark:bg-indigo-950/60 text-indigo-850 dark:text-indigo-300 border-indigo-500 scale-102 font-bold shadow-md"
                        : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-850 border-transparent"
                    }`}
                  >
                    <FolderIcon className={`h-3.5 w-3.5 shrink-0 ${isDragIconHovered ? "text-indigo-550 animate-bounce" : "text-gray-400"}`} />
                    <span className="truncate">{folder.name}</span>
                  </button>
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
                  <button
                    key={tag.id}
                    id={`sidebar_tag_${tag.id}`}
                    onClick={() => handleTagClick(tag.name)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-mono leading-none rounded-full font-bold shadow-sm select-none cursor-pointer transition transform hover:scale-102 active:scale-98"
                    style={{
                      backgroundColor: isSel ? hex : `${hex}20`,
                      border: `1px solid ${hex}55`,
                      color: isSel ? "#ffffff" : hex
                    }}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${isSel ? "bg-white" : ""}`} style={{ backgroundColor: isSel ? undefined : hex }} />
                    {tag.name}
                  </button>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* Footer Branding Credit */}
      <div className="p-4 border-t border-gray-100 dark:border-gray-800 text-[10px] text-gray-400 font-mono text-center select-none" id="sidebar_credits">
        v{(import.meta as any).env?.VITE_APP_VERSION || "1.0.0"} | Offline Secured
      </div>
    </aside>
  );
}
