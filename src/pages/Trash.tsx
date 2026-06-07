/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Bookmark, EmailContact } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import { Trash2, RotateCcw, AlertOctagon, Mail, BookMarked, ShieldAlert } from "lucide-react";

interface TrashProps {
  trashBookmarks: Bookmark[];
  trashEmails: EmailContact[];
  onRestoreBookmark: (id: string) => void;
  onRestoreEmail: (id: string) => void;
  onPurgeBookmark: (id: string) => void;
  onPurgeEmail: (id: string) => void;
  onClearTrash: () => void;
}

export function Trash({
  trashBookmarks,
  trashEmails,
  onRestoreBookmark,
  onRestoreEmail,
  onPurgeBookmark,
  onPurgeEmail,
  onClearTrash
}: TrashProps) {
  const { t, language } = useLanguage();

  const totalTrashCount = trashBookmarks.length + trashEmails.length;

  return (
    <div className="space-y-6" id="trash_view_container">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800" id="trash_head_block">
        <div className="flex items-center gap-2">
          <Trash2 className="h-5 w-5 text-gray-500" />
          <h2 className="font-sans font-bold text-lg text-gray-950 dark:text-white">{t("trash")}</h2>
        </div>

        {totalTrashCount > 0 && (
          <button
            id="btn_clear_entire_trash_bin"
            onClick={onClearTrash}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold cursor-pointer transition active:scale-95 flex items-center gap-1.5 shadow-md shadow-rose-600/10"
          >
            <AlertOctagon className="h-4 w-4" />
            <span>مسح المهملات بالكامل</span>
          </button>
        )}
      </div>

      {totalTrashCount === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 rounded-3xl" id="empty_trash_banner">
          <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-full inline-block mb-3 text-gray-400">
            <Trash2 className="h-10 w-10" />
          </div>
          <h3 className="font-sans font-bold text-gray-800 dark:text-gray-200 text-sm">سلة المهملات فارغة</h3>
          <p className="text-gray-400 text-xs mt-1 leading-relaxed">لم يتم نقل أي روابط أو إيميلات للمهملات مؤخراً.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="trash_split_decks">
          
          {/* DELETED WEBSITES INDEX */}
          <section className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 rounded-2xl p-5 space-y-4" id="deleted_bookmarks_deck">
            <div className="flex items-center gap-2 border-b border-gray-50 dark:border-gray-800 pb-2">
              <BookMarked className="h-4.5 w-4.5 text-indigo-500" />
              <h3 className="font-sans font-bold text-sm text-gray-950 dark:text-white">المواقع والروابط المحذوفة ({trashBookmarks.length})</h3>
            </div>

            {trashBookmarks.length === 0 ? (
              <p className="text-gray-400 text-xs italic text-center py-8">لا توجد مواقع محذوفة</p>
            ) : (
              <div className="space-y-3.5" id="trash_bookmarks_stack">
                {trashBookmarks.map((tb) => (
                  <div
                    key={tb.id}
                    id={`deleted_b_row_${tb.id}`}
                    className="p-3.5 rounded-xl border border-gray-100 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-950/20 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 pr-1">
                      <h4 className="font-sans font-semibold text-xs text-gray-900 dark:text-white truncate">{tb.title}</h4>
                      <p className="text-[10px] font-mono text-gray-400 truncate mt-0.5">{tb.url}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        id={`btn_restore_b_${tb.id}`}
                        onClick={() => onRestoreBookmark(tb.id)}
                        className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-800 text-emerald-600 dark:text-emerald-400 transition cursor-pointer"
                        title="استرجاع"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        id={`btn_purge_b_${tb.id}`}
                        onClick={() => onPurgeBookmark(tb.id)}
                        className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-800 text-rose-600 dark:text-rose-450 transition cursor-pointer"
                        title="حذف نهائي"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* DELETED EMAILS INDEX */}
          <section className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 rounded-2xl p-5 space-y-4" id="deleted_emails_deck">
            <div className="flex items-center gap-2 border-b border-gray-50 dark:border-gray-800 pb-2">
              <Mail className="h-4.5 w-4.5 text-emerald-500" />
              <h3 className="font-sans font-bold text-sm text-gray-950 dark:text-white">جهات الاتصال المحذوفة ({trashEmails.length})</h3>
            </div>

            {trashEmails.length === 0 ? (
              <p className="text-gray-400 text-xs italic text-center py-8">لا توجد إيميلات محذوفة</p>
            ) : (
              <div className="space-y-3.5" id="trash_emails_stack">
                {trashEmails.map((te) => (
                  <div
                    key={te.id}
                    id={`deleted_e_row_${te.id}`}
                    className="p-3.5 rounded-xl border border-gray-100 dark:border-gray-800/80 bg-gray-50/50 dark:bg-gray-950/20 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 pr-1">
                      <h4 className="font-sans font-semibold text-xs text-gray-900 dark:text-white truncate">{te.name || te.email}</h4>
                      <p className="text-[10px] font-mono text-gray-400 truncate mt-0.5">{te.email}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        id={`btn_restore_e_${te.id}`}
                        onClick={() => onRestoreEmail(te.id)}
                        className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-800 text-emerald-600 dark:text-emerald-400 transition cursor-pointer"
                        title="استرجاع"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        id={`btn_purge_e_${te.id}`}
                        onClick={() => onPurgeEmail(te.id)}
                        className="p-1.5 rounded-lg border border-gray-200 dark:border-gray-700 hover:bg-white dark:hover:bg-gray-800 text-rose-600 dark:text-rose-455 transition cursor-pointer"
                        title="حذف نهائي"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>
      )}
    </div>
  );
}
