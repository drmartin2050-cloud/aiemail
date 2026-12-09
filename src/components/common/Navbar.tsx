/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useFirebase } from "../../contexts/FirebaseContext";
import { lockWorkspaceSession } from "./PasswordGate";
import { BookMarked, Mail, Sun, Moon, Languages, CloudOff, LogOut, Database, Lock } from "lucide-react";

interface NavbarProps {
  bookmarksCount: number;
  emailsCount: number;
  supabaseConnected?: boolean;
  onOpenSupabaseExplorer?: () => void;
  onLockApp?: () => void;
}

export function Navbar({
  bookmarksCount,
  emailsCount,
  supabaseConnected = false,
  onOpenSupabaseExplorer,
  onLockApp
}: NavbarProps) {
  const { language, setLanguage, t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const { user, loadingAuth, signInWithGoogle, signOutUser } = useFirebase();
  const isAr = language === "ar";

  return (
    <nav
      id="main_app_navbar"
      className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 h-16 px-4 md:px-6 flex items-center justify-between shadow-sm sticky top-0 z-40"
    >
      {/* Brand logo & title */}
      <div className="flex items-center gap-2.5" id="navbar_brand">
        <div className="p-2 bg-indigo-600 rounded-xl text-white shadow-sm flex items-center justify-center">
          <BookMarked className="h-5 w-5" />
        </div>
        <h1 className="font-sans font-extrabold text-gray-900 dark:text-white text-base md:text-lg tracking-tight select-none truncate">
          {t("appName")}
        </h1>
      </div>

      {/* Counters & Setting triggers */}
      <div className="flex items-center gap-2.5 md:gap-4" id="navbar_control_rack">
        {/* Quick Counters (Desktop only) */}
        <div className="hidden sm:flex items-center gap-2.5 text-xs" id="navbar_counters">
          <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-gray-800 px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-700">
            <BookMarked className="h-3.5 w-3.5 text-indigo-500" />
            <span className="font-sans text-gray-600 dark:text-gray-300 font-medium">{t("bookmarks")}:</span>
            <span className="font-mono text-gray-900 dark:text-white font-bold">{bookmarksCount}</span>
          </div>

          <div className="flex items-center gap-1.5 bg-gray-100 dark:bg-gray-800 px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-700">
            <Mail className="h-3.5 w-3.5 text-indigo-500" />
            <span className="font-sans text-gray-600 dark:text-gray-300 font-medium">{t("emails")}:</span>
            <span className="font-mono text-gray-900 dark:text-white font-bold">{emailsCount}</span>
          </div>

          {onOpenSupabaseExplorer && (
            <button
              id="navbar_supabase_explorer_btn"
              type="button"
              onClick={onOpenSupabaseExplorer}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-bold transition cursor-pointer ${
                supabaseConnected
                  ? "bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300"
                  : "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-teal-300"
              }`}
              title={isAr ? "فتح مستكشف قاعدة بيانات سبيس (Supabase)" : "Open Supabase Explorer"}
            >
              <Database className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Supabase</span>
              <span
                className={`h-2 w-2 rounded-full ${
                  supabaseConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                }`}
              />
            </button>
          )}
        </div>

        {/* Global Controls Partition */}
        <div
          className="flex items-center gap-1.5 md:gap-2 border-l border-gray-200 dark:border-gray-800 pl-3 rtl:border-l-0 rtl:border-r rtl:pl-0 rtl:pr-3"
          id="global_toggles"
        >
          {/* Lock Workspace Button */}
          {onLockApp && (
            <button
              id="navbar_lock_btn"
              type="button"
              onClick={() => {
                lockWorkspaceSession();
                onLockApp();
              }}
              className="p-2 rounded-xl text-gray-600 dark:text-gray-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-600 dark:hover:text-rose-400 border border-transparent hover:border-rose-200 dark:hover:border-rose-900 transition cursor-pointer flex items-center gap-1 text-xs font-bold"
              title={isAr ? "قفل البرنامج بكلمة المرور" : "Lock Workspace"}
            >
              <Lock className="h-4 w-4" />
              <span className="hidden md:inline">{isAr ? "قفل" : "Lock"}</span>
            </button>
          )}

          {/* Language Toggle Button */}
          <button
            id="navbar_lang_btn"
            type="button"
            onClick={() => setLanguage(language === "ar" ? "en" : "ar")}
            className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-indigo-600 dark:hover:text-indigo-400 border border-transparent hover:border-gray-200 dark:hover:border-gray-700 transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            title={language === "ar" ? "Switch to English" : "تحويل إلى العربية"}
          >
            <Languages className="h-4 w-4" />
            <span>{language === "ar" ? "EN" : "العربية"}</span>
          </button>

          {/* Theme Toggle Button */}
          <button
            id="navbar_theme_btn"
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-indigo-600 dark:hover:text-indigo-400 border border-transparent hover:border-gray-200 dark:hover:border-gray-700 transition cursor-pointer"
            title={theme === "dark" ? t("themeLight") : t("themeDark")}
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Firebase Authentication Sync Block */}
          {!loadingAuth && (
            <div className="flex items-center gap-2 border-l border-gray-200 dark:border-gray-800 pl-2 rtl:border-l-0 rtl:border-r rtl:pl-0 rtl:pr-2">
              {user ? (
                <div className="flex items-center gap-2" id="navbar_auth_user_box">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || "User"}
                      className="h-7 w-7 rounded-full border border-indigo-500/50"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="h-7 w-7 rounded-full bg-indigo-100 dark:bg-indigo-950 flex items-center justify-center text-xs text-indigo-600 font-bold border border-indigo-500/25">
                      {user.email?.charAt(0).toUpperCase() || "U"}
                    </div>
                  )}
                  <div className="hidden md:flex flex-col text-right rtl:text-right" id="navbar_auth_user_details">
                    <span
                      className="text-[10px] font-bold text-gray-900 dark:text-white leading-tight block truncate max-w-[160px]"
                      title={user.email || ""}
                    >
                      {user.email || user.displayName}
                    </span>
                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 leading-none mt-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                      <span>{isAr ? "قاعدة بيانات مستقلة مخصصة" : "Independent Database Active"}</span>
                    </span>
                  </div>
                  <button
                    id="navbar_logout_btn"
                    type="button"
                    onClick={signOutUser}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition cursor-pointer"
                    title={isAr ? "تسجيل الخروج" : "Sign Out"}
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  id="navbar_login_btn"
                  type="button"
                  onClick={signInWithGoogle}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold border border-indigo-200 dark:border-indigo-900/50 flex items-center gap-1.5 cursor-pointer transition"
                  title={isAr ? "مزامنة سحابية باستخدام جوجل" : "Cloud Sync via Google"}
                >
                  <CloudOff className="h-4 w-4 text-gray-400" />
                  <span className="hidden sm:inline">{isAr ? "ربط السحابة" : "Cloud Sync"}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
