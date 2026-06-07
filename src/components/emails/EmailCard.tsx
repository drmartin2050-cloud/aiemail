/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { EmailContact, PriorityType, Folder } from "../../types";
import { useLanguage } from "../../contexts/LanguageContext";
import { Mail, Star, Edit, Trash2, CheckCircle2, AlertOctagon, PhoneCall, Calendar, Building, Folder as FolderIcon, FolderPlus } from "lucide-react";

interface EmailCardProps {
  contact: EmailContact;
  onEdit: (e: EmailContact) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (e: EmailContact) => void;
  onRecordTouch: (id: string) => void;
  folders?: Folder[];
  onMoveToFolder?: (itemId: string, itemType: "bookmark" | "email", folderId: string | null) => void;
}

export function EmailCard({ contact, onEdit, onDelete, onToggleFavorite, onRecordTouch, folders, onMoveToFolder }: EmailCardProps) {
  const { t, language } = useLanguage();

  const currentFolder = contact.folderId && folders
    ? folders.find(f => f.id === contact.folderId)
    : null;

  const priorityColors = {
    [PriorityType.HIGH]: "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400 border-red-150/40",
    [PriorityType.MEDIUM]: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border-amber-150/40",
    [PriorityType.LOW]: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200/40"
  };

  const formattedDate = contact.lastContacted 
    ? new Date(contact.lastContacted).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
    : undefined;

  return (
    <div
      id={`email_card_${contact.id}`}
      draggable="true"
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", JSON.stringify({ id: contact.id, type: "email" }));
        e.dataTransfer.effectAllowed = "move";
      }}
      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-gray-300 dark:hover:border-gray-700 transition flex flex-col justify-between overflow-hidden relative cursor-grab active:cursor-grabbing"
    >
      {/* Disposable Spam Guard banner */}
      {contact.isDisposable && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border-b border-amber-100 dark:border-amber-900/40 px-5 py-2 -mx-5 -mt-5 mb-4 flex items-center gap-2 text-amber-700 dark:text-amber-400 text-xs font-sans font-semibold" id={`email_banner_unsafe_${contact.id}`}>
          <AlertOctagon className="h-4 w-4 shrink-0 text-amber-500" />
          <span>{t("disposable")}</span>
        </div>
      )}

      {/* Profile */}
      <div>
        <div className="flex items-start justify-between gap-3 mb-3" id={`email_card_header_${contact.id}`}>
          <div className="flex items-center gap-3 min-w-0" id={`email_card_meta_${contact.id}`}>
            <div className={`p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800 shrink-0 border border-gray-150/30 text-indigo-500`}>
              <Mail className="h-5 w-5" />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5" id={`title_verified_row_${contact.id}`}>
                <h4 className="font-sans font-bold text-gray-950 dark:text-white text-sm truncate tracking-tight" id={`email_contact_name_${contact.id}`}>
                  {contact.name || t("noFolder").substring(3)}
                </h4>
                {contact.verified && (
                  <span title={t("verifiedEmails")} id={`verified_badge_${contact.id}`} className="inline-flex items-center">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 fill-emerald-500/10 shrink-0" />
                  </span>
                )}
              </div>
              
              <a
                id={`email_contact_mailto_${contact.id}`}
                href={`mailto:${contact.email}`}
                className="text-xs font-mono text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline block truncate mt-0.5"
              >
                {contact.email}
              </a>
            </div>
          </div>

          <button
            id={`btn_toggle_favorite_email_${contact.id}`}
            onClick={() => onToggleFavorite(contact)}
            className={`p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer ${contact.favorite ? "text-amber-500 fill-amber-500" : "text-gray-400"}`}
          >
            <Star className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Company tagging */}
        {contact.company && (
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-gray-400 font-sans mb-3" id={`company_row_${contact.id}`}>
            <Building className="h-3.5 w-3.5 text-gray-400 shrink-0" />
            <span className="truncate">{contact.company}</span>
            {contact.domain && <span className="text-[10px] text-gray-400 font-mono">({contact.domain})</span>}
          </div>
        )}

        {/* Notes excerpt */}
        {contact.notes && (
          <p className="text-gray-650 dark:text-gray-300 text-xs font-sans leading-relaxed my-2 line-clamp-2" id={`email_card_notes_${contact.id}`}>
            {contact.notes}
          </p>
        )}
      </div>

      {/* Info labels & Counter */}
      <div className="space-y-3.5 pt-3 border-t border-gray-100 dark:border-gray-800" id={`email_card_footer_${contact.id}`}>
        
        <div className="flex items-center justify-between gap-1 flex-wrap" id={`email_card_pills_row_${contact.id}`}>
          {/* Priority Pill */}
          <span className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${priorityColors[contact.priority]}`} id={`priority_pill_${contact.id}`}>
            {t(`priority${contact.priority.charAt(0).toUpperCase() + contact.priority.slice(1)}`)}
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
            <span className="text-[10px] font-sans font-medium text-indigo-700 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100/50 dark:border-indigo-950 px-2 py-0.5 rounded-md">
              {t(`categories.${contact.category}`)}
            </span>
          </div>
        </div>

        {/* Communication History Interaction Counter */}
        <div className="bg-gray-50 dark:bg-gray-850/20 p-2.5 rounded-xl border border-gray-100 dark:border-gray-800 flex items-center justify-between" id={`email_touch_area_${contact.id}`}>
          <div className="min-w-0" id={`touch_counter_info_${contact.id}`}>
            <div className="flex items-center gap-1 text-[10px] text-gray-500 dark:text-gray-400" id={`touch_timestamp_row_${contact.id}`}>
              <Calendar className="h-3 w-3" />
              <span className="truncate">
                {formattedDate ? `${t("lastContactedLabel")} ${formattedDate}` : "لم يتم التواصل بعد"}
              </span>
            </div>
            <p className="text-xs font-semibold text-gray-900 dark:text-white mt-1" id={`touch_counter_text_${contact.id}`}>
              {contact.communicationCount || 0} <span className="text-[10px] text-gray-400 font-sans font-normal">تواصل دائم</span>
            </p>
          </div>

          <button
            id={`btn_register_touch_${contact.id}`}
            onClick={() => onRecordTouch(contact.id)}
            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer transition transform hover:scale-102 active:scale-98 select-none"
          >
            <PhoneCall className="h-3 w-3" />
            <span>تسجيل</span>
          </button>
        </div>

        {/* Action button strip */}
        <div className="flex items-center justify-between pt-1" id={`email_card_actions_${contact.id}`}>
          <span className="text-[9px] font-mono text-gray-400">
            {new Date(contact.createdAt).toLocaleDateString(language === "ar" ? "ar-EG" : "en-US", { year: "numeric", month: "short", day: "numeric" })}
          </span>

          <div className="flex items-center gap-1.5">
            {/* Folders Action Native Overlay */}
            <div className="relative group/folder" id={`email_folder_sel_wrap_${contact.id}`}>
              <button
                id={`btn_folder_select_${contact.id}`}
                type="button"
                className="p-1.5 rounded-lg border border-gray-100 dark:border-gray-800 text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer flex items-center justify-center"
                title={language === "ar" ? "نقل إلى ملف" : "Move to folder"}
              >
                <FolderPlus className="h-3.5 w-3.5" />
              </button>
              <select
                id={`folder_select_native_email_${contact.id}`}
                value={contact.folderId || ""}
                onChange={(e) => {
                  const val = e.target.value;
                  if (onMoveToFolder) {
                    onMoveToFolder(contact.id, "email", val || null);
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              >
                <option value="" className="text-gray-900 bg-white dark:bg-gray-900">{t("noFolder")}</option>
                {folders
                  ?.filter((f) => f.type === "email" || f.type === "all")
                  .map((f) => (
                    <option key={f.id} value={f.id} className="text-gray-900 bg-white dark:bg-gray-900">
                      {f.name}
                    </option>
                  ))}
              </select>
            </div>

            <button
              id={`btn_edit_email_${contact.id}`}
              onClick={() => onEdit(contact)}
              className="p-1.5 rounded-lg border border-gray-100 dark:border-gray-800 text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer"
              title={t("edit")}
            >
              <Edit className="h-3.5 w-3.5" />
            </button>
            <button
              id={`btn_delete_email_${contact.id}`}
              onClick={() => onDelete(contact.id)}
              className="p-1.5 rounded-lg border border-gray-100 dark:border-gray-800 text-gray-450 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-gray-50 dark:hover:bg-gray-800 transition cursor-pointer"
              title={t("delete")}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
