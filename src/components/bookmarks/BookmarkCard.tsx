/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Bookmark, CategoryType, Folder } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { ExternalLink, Star, Edit, Trash2, AlertTriangle, BookOpen, Layers, Folder as FolderIcon, FolderPlus, Sparkles } from "lucide-react";

interface BookmarkCardProps {
  bookmark: Bookmark;
  onEdit: (b: Bookmark) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (b: Bookmark) => void;
  folders?: Folder[];
  onMoveToFolder?: (itemId: string, itemType: "bookmark" | "email", folderId: string | null) => void;
  onSmartFix?: (bookmark: Bookmark) => void;
}

export function BookmarkCard({ bookmark, onEdit, onDelete, onToggleFavorite, folders, onMoveToFolder, onSmartFix }: BookmarkCardProps) {
  const { t, language } = useLanguage();

  const formattedDate = bookmark.createdAt
    ? new Date(bookmark.createdAt).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", { year: "numeric", month: "short", day: "numeric" })
    : undefined;

  const currentFolder = bookmark.folderId && folders 
    ? folders.find(f => f.id === bookmark.folderId)
    : null;

  return (
    <div
      id={`bookmark_card_${bookmark.id}`}
      draggable="true"
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", JSON.stringify({ id: bookmark.id, type: "bookmark" }));
        e.dataTransfer.effectAllowed = "move";
      }}
      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-gray-300 dark:hover:border-gray-700 transition flex flex-col justify-between overflow-hidden relative cursor-grab active:cursor-grabbing"
    >
      {/* Broken Website Warning Banner */}
      {bookmark.isBroken && (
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
        <div className="flex items-start justify-between gap-3 mb-3" id={`bookmark_card_header_${bookmark.id}`}>
          <div className="flex items-center gap-3 min-w-0" id={`bookmark_card_meta_${bookmark.id}`}>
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
              <h4 className="font-sans font-bold text-gray-950 dark:text-white text-sm truncate tracking-tight mb-0.5" id={`bookmark_title_${bookmark.id}`}>
                {bookmark.title || t("noFolder").substring(3)}
              </h4>
              
              <a
                id={`bookmark_link_${bookmark.id}`}
                href={bookmark.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-mono text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline flex items-center gap-1 mt-0.5"
              >
                <span className="truncate max-w-[150px]">{bookmark.url}</span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </a>
            </div>
          </div>

          <button
            id={`btn_toggle_favorite_bookmark_${bookmark.id}`}
            onClick={() => onToggleFavorite(bookmark)}
            className={`p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer shrink-0 ${bookmark.favorite ? "text-amber-500 fill-amber-500" : "text-gray-400"}`}
          >
            <Star className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Description */}
        {bookmark.description && (
          <p className="text-gray-650 dark:text-gray-350 text-xs font-sans leading-relaxed my-2 line-clamp-2" id={`bookmark_desc_${bookmark.id}`}>
            {bookmark.description}
          </p>
        )}

        {/* Tags mapping */}
        {bookmark.tags && bookmark.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1.5 pb-2" id={`bookmark_tags_row_${bookmark.id}`}>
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
      <div className="space-y-3.5 pt-3 border-t border-gray-100 dark:border-gray-800 mt-2" id={`bookmark_card_footer_${bookmark.id}`}>
        <div className="flex items-center justify-between gap-1" id={`bookmark_card_pills_row_${bookmark.id}`}>
          {/* Format date tag */}
          <span className="text-[10px] font-mono text-gray-450 dark:text-gray-500 translate-y-0.5">
            {formattedDate || ""}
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

        {/* Action button strip */}
        <div className="flex items-center justify-end gap-1.5" id={`bookmark_card_actions_${bookmark.id}`}>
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

          <button
            id={`btn_edit_bookmark_${bookmark.id}`}
            onClick={() => onEdit(bookmark)}
            className="p-1.5 rounded-lg border border-gray-100 dark:border-gray-805 text-gray-450 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer"
            title={t("edit")}
          >
            <Edit className="h-3.5 w-3.5" />
          </button>
          <button
            id={`btn_delete_bookmark_${bookmark.id}`}
            onClick={() => onDelete(bookmark.id)}
            className="p-1.5 rounded-lg border border-gray-100 dark:border-gray-805 text-gray-450 hover:text-rose-600 dark:hover:text-rose-455 hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer"
            title={t("delete")}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
