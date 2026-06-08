/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Bookmark, CategoryType, Folder } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { ExternalLink, Star, Edit, Trash2, AlertTriangle, BookOpen, Layers, Folder as FolderIcon, FolderPlus, Sparkles, Eye } from "lucide-react";

interface BookmarkCardProps {
  bookmark: Bookmark;
  onEdit?: (b: Bookmark) => void;
  onDelete?: (id: string) => void;
  onToggleFavorite?: (b: Bookmark) => void;
  folders?: Folder[];
  onMoveToFolder?: (itemId: string, itemType: "bookmark" | "email", folderId: string | null) => void;
  onSmartFix?: (bookmark: Bookmark) => void;
  onVisit?: (id: string) => void;
  isPreview?: boolean;
  isLoadingPreview?: boolean;
}

export function BookmarkCard({ 
  bookmark, 
  onEdit, 
  onDelete, 
  onToggleFavorite, 
  folders, 
  onMoveToFolder, 
  onSmartFix,
  onVisit,
  isPreview = false,
  isLoadingPreview = false
}: BookmarkCardProps) {
  const { t, language } = useLanguage();

  const formattedDate = bookmark.createdAt
    ? new Date(bookmark.createdAt).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", { year: "numeric", month: "short", day: "numeric" })
    : undefined;

  const currentFolder = bookmark.folderId && folders 
    ? folders.find(f => f.id === bookmark.folderId)
    : null;

  if (isLoadingPreview) {
    return (
      <div 
        id="bookmark_card_preview_loading"
        className="bg-white dark:bg-gray-900 border-2 border-dashed border-indigo-300 dark:border-indigo-805 rounded-2xl p-6 shadow-sm flex flex-col justify-between h-44 animate-pulse relative"
      >
        <div className="absolute top-2.5 right-3.5 bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-full flex items-center gap-1">
          <Sparkles className="h-3 w-3 text-indigo-550 animate-spin" />
          <span className="text-[9px] font-sans font-extrabold text-indigo-650 dark:text-indigo-400">
            {language === "ar" ? "جاري الاستخلاص الذكي..." : "AI Autoextracting..."}
          </span>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 bg-gray-100 dark:bg-gray-800 rounded-xl shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className="h-3.5 bg-gray-200 dark:bg-gray-800 rounded-md w-2/3" />
              <div className="h-2.5 bg-gray-150 dark:bg-gray-800/80 rounded-md w-1/2" />
            </div>
          </div>
          <div className="space-y-2 mt-2">
            <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded-md w-full" />
            <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded-md w-5/6" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      id={isPreview ? "bookmark_card_preview" : `bookmark_card_${bookmark.id}`}
      draggable={!isPreview ? "true" : "false"}
      onDragStart={(e) => {
        if (isPreview) return;
        e.dataTransfer.setData("text/plain", JSON.stringify({ id: bookmark.id, type: "bookmark" }));
        e.dataTransfer.effectAllowed = "move";
      }}
      className={`bg-white dark:bg-gray-900 border rounded-2xl p-5 shadow-sm transition flex flex-col justify-between overflow-hidden relative ${
        isPreview 
          ? "border-indigo-450 dark:border-indigo-800 ring-2 ring-indigo-500/10" 
          : "border-gray-200 dark:border-gray-800 hover:shadow-md hover:border-gray-300 dark:hover:border-gray-700 cursor-grab active:cursor-grabbing"
      }`}
    >
      {/* Live AI Preview Badge */}
      {isPreview && (
        <div className="absolute top-2.5 right-3.5 bg-indigo-500 text-white px-2 py-0.5 rounded-full flex items-center gap-1 shadow-sm text-[9px] font-sans font-black tracking-wider uppercase">
          <Sparkles className="h-2.5 w-2.5 fill-white text-white animate-pulse" />
          <span>{language === "ar" ? "معاينة حية 🎉" : "AI Preview 🎉"}</span>
        </div>
      )}

      {/* Broken Website Warning Banner */}
      {!isPreview && bookmark.isBroken && (
        <div className="bg-rose-50 dark:bg-rose-950/20 border-b border-rose-100 dark:border-rose-900/40 px-5 py-2.5 -mx-5 -mt-5 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-rose-700 dark:text-rose-455 text-xs font-sans font-semibold" id={`bookmark_banner_dead_${bookmark.id}`}>
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-500" />
            <span>{t("brokenLinkBanner")}</span>
          </div>
          <button
            id={`btn_smart_fix_${bookmark.id}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (onSmartFix) {
                onSmartFix(bookmark);
              }
            }}
            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 dark:bg-rose-500/20 dark:hover:bg-rose-500/35 text-white dark:text-rose-300 font-sans font-bold flex items-center gap-1 transition cursor-pointer self-start sm:self-auto shrink-0"
          >
            <Sparkles className="h-3 w-3" />
            <span>{language === "ar" ? "أصلح بالذكاء الاصطناعي" : "AI Smart Repair"}</span>
          </button>
        </div>
      )}

      {/* Meta & Info */}
      <div>
        <div className="flex items-start justify-between gap-3 mb-3" id={isPreview ? "bookmark_card_preview_header" : `bookmark_card_header_${bookmark.id}`}>
          <div className="flex items-center gap-3 min-w-0" id={isPreview ? "bookmark_card_preview_meta" : `bookmark_card_meta_${bookmark.id}`}>
            {bookmark.faviconUrl ? (
              <img
                src={bookmark.faviconUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="h-9 w-9 rounded-xl border border-gray-150/40 object-cover shrink-0"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = "none";
                }}
              />
            ) : (
              <div className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 shrink-0 border border-gray-150/30 text-indigo-500">
                <BookOpen className="h-5 w-5" />
              </div>
            )}

            <div className="min-w-0">
              <h4 className="font-sans font-bold text-gray-950 dark:text-white text-sm truncate tracking-tight mb-0.5" id={isPreview ? "bookmark_preview_title" : `bookmark_title_${bookmark.id}`}>
                {bookmark.title || t("noFolder").substring(3)}
              </h4>
              
              <a
                id={isPreview ? "bookmark_preview_link" : `bookmark_link_${bookmark.id}`}
                href={bookmark.url || "#"}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (isPreview) {
                    e.preventDefault();
                  } else {
                    if (onVisit) onVisit(bookmark.id);
                  }
                }}
                className="text-xs font-mono text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:underline flex items-center gap-1 mt-1 break-all"
                title={bookmark.url || ""}
              >
                <span>{bookmark.url || "example.com"}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {bookmark.url && !isPreview && (
              <button
                id={`btn_preview_site_${bookmark.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onVisit) onVisit(bookmark.id);
                  window.open(bookmark.url, "_blank");
                }}
                className="p-1.5 rounded-lg border border-indigo-100 dark:border-indigo-950/40 bg-indigo-50/50 hover:bg-indigo-100 dark:bg-indigo-950/20 dark:hover:bg-indigo-900/45 text-indigo-600 dark:text-indigo-400 transition cursor-pointer flex items-center justify-center shrink-0"
                title={language === "ar" ? "معاينة سريعة للموقع في نافذة جديدة" : "Quick site preview in new tab"}
              >
                <Eye className="h-4 w-4" />
              </button>
            )}

            {!isPreview && onToggleFavorite && (
              <button
                id={`btn_toggle_favorite_bookmark_${bookmark.id}`}
                onClick={() => onToggleFavorite(bookmark)}
                className={`p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer shrink-0 ${bookmark.favorite ? "text-amber-500 fill-amber-500" : "text-gray-400"}`}
              >
                <Star className="h-4.5 w-4.5" />
              </button>
            )}
          </div>
        </div>

        {/* Description */}
        {bookmark.description && (
          <p className="text-gray-650 dark:text-gray-350 text-xs font-sans leading-relaxed my-2 line-clamp-2" id={isPreview ? "bookmark_preview_desc" : `bookmark_desc_${bookmark.id}`}>
            {bookmark.description}
          </p>
        )}

        {/* Tags mapping */}
        {bookmark.tags && bookmark.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1.5 pb-2" id={isPreview ? "bookmark_preview_tags_row" : `bookmark_tags_row_${bookmark.id}`}>
            {bookmark.tags.map((tag) => (
              <span
                key={tag}
                className="text-[10px] font-mono bg-gray-100 dark:bg-gray-800/80 text-gray-600 dark:text-gray-400 px-2 py-0.5 rounded-full"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer controls */}
      <div className="space-y-3.5 pt-3 border-t border-gray-100 dark:border-gray-800 mt-2" id={isPreview ? "bookmark_preview_footer" : `bookmark_card_footer_${bookmark.id}`}>
        <div className="flex items-center justify-between gap-1" id={isPreview ? "bookmark_preview_pills_row" : `bookmark_card_pills_row_${bookmark.id}`}>
          {/* Format date tag */}
          <span className="text-[10px] font-mono text-gray-450 dark:text-gray-500 translate-y-0.5">
            {isPreview ? (language === "ar" ? "تاريخ اليوم" : "Today") : (formattedDate || "")}
          </span>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Folder Pill */}
            {currentFolder && (
              <span className="text-[10px] font-sans font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-100/50 dark:border-amber-950 px-2 py-0.5 rounded-md truncate max-w-[120px] flex items-center gap-1" title={currentFolder.name}>
                <FolderIcon className="h-3 w-3 shrink-0" />
                <span className="truncate">{currentFolder.name.replace(/\s*\(.*\)/, "")}</span>
              </span>
            )}

            {/* Category Pill */}
            <span className="text-[10px] font-sans font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100/50 dark:border-emerald-950 px-2.5 py-0.5 rounded-md">
              {t(`categories.${bookmark.category}`)}
            </span>
          </div>
        </div>

        {/* Action button strip (only if not preview) */}
        {!isPreview && (
          <div className="flex items-center justify-between gap-1.5 mt-2 pt-1" id={`bookmark_card_actions_${bookmark.id}`}>
            {bookmark.url ? (
              <a
                id={`btn_visit_direct_${bookmark.id}`}
                href={bookmark.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (onVisit) onVisit(bookmark.id);
                }}
                className="px-3 py-1.5 text-[11px] font-sans font-bold bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-950/70 text-indigo-700 dark:text-indigo-400 rounded-xl border border-indigo-100/30 dark:border-indigo-950/50 transition flex items-center gap-1 select-none shrink-0 cursor-pointer"
                title={language === "ar" ? "زيارة الموقع الرابط السريع" : "Visit URL"}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{language === "ar" ? "زيارة الموقع" : "Visit site"}</span>
              </a>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-1.5">
              {/* Folders Action Native Overlay */}
              <div className="relative group/folder" id={`bookmark_folder_sel_wrap_${bookmark.id}`}>
                <button
                  id={`btn_folder_select_${bookmark.id}`}
                  type="button"
                  className="p-1.5 rounded-lg border border-gray-100 dark:border-gray-805 text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer flex items-center justify-center"
                  title={language === "ar" ? "نقل إلى ملف" : "Move to folder"}
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                </button>
                <select
                  id={`folder_select_native_${bookmark.id}`}
                  value={bookmark.folderId || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (onMoveToFolder) {
                      onMoveToFolder(bookmark.id, "bookmark", val || null);
                    }
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                >
                  <option value="" className="text-gray-900 bg-white dark:bg-gray-900">{t("noFolder")}</option>
                  {folders
                    ?.filter((f) => f.type === "bookmark" || f.type === "all")
                    .map((f) => (
                      <option key={f.id} value={f.id} className="text-gray-900 bg-white dark:bg-gray-900">
                        {f.name}
                      </option>
                    ))}
                </select>
              </div>

              {onEdit && (
                <button
                  id={`btn_edit_bookmark_${bookmark.id}`}
                  onClick={() => onEdit(bookmark)}
                  className="p-1.5 rounded-lg border border-gray-100 dark:border-gray-805 text-gray-450 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer"
                  title={t("edit")}
                >
                  <Edit className="h-3.5 w-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  id={`btn_delete_bookmark_${bookmark.id}`}
                  onClick={() => onDelete(bookmark.id)}
                  className="p-1.5 rounded-lg border border-gray-100 dark:border-gray-805 text-gray-450 hover:text-rose-600 dark:hover:text-rose-455 hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer"
                  title={t("delete")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
