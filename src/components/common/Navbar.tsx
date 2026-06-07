/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { useTheme } from "../../contexts/ThemeContext";
import { useFirebase } from "../../contexts/FirebaseContext";
import { BookMarked, Mail, Sun, Moon, Languages, Cloud, CloudOff, LogOut } from "lucide-react";

interface NavbarProps {
  bookmarksCount: number;
  emailsCount: number;
}

export function Navbar({ bookmarksCount, emailsCount }: NavbarProps) {
  const { language, setLanguage, t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const { user, loadingAuth, signInWithGoogle, signOutUser } = useFirebase();

  return (
    <nav
      id="main_app_navbar"
      className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 h-16 px-6 flex items-center justify-between shadow-sm sticky top-0 z-40"
    >
      {/* Brand logo & title */}
      <div className="flex items-center gap-2.5" id="navbar_brand">
        <div className="p-2 bg-indigo-600 rounded-xl text-white shadow-sm flex items-center justify-center">
          <BookMarked className="h-5 w-5" />
        </div>
        <h1 className="font-sans font-extrabold text-gray-900 dark:text-white text-base md:text-lg tracking-tight select-none">
          {t("appName")}
        </h1>
      </div>

      {/* Counters & Setting triggers */}
      <div className="flex items-center gap-4" id="navbar_control_rack">
        
        {/* Quick Counters (Desktop only) */}
        <div className="hidden sm:flex items-center gap-3 text-xs" id="navbar_counters">
          <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-gray-850 px-3 py-1.5 rounded-full border border-gray-150/40 dark:border-gray-800">
            <BookMarked className="h-3.5 w-3.5 text-indigo-500" />
            <span className="font-sans text-gray-600 dark:text-gray-300 font-medium">{t("bookmarks")}:</span>
            <span className="font-mono text-gray-900 dark:text-white font-bold">{bookmarksCount}</span>
          </div>

          <div className="flex items-center gap-1.5 bg-gray-50 dark:bg-gray-850 px-3 py-1.5 rounded-full border border-gray-150/40 dark:border-gray-800">
            <Mail className="h-3.5 w-3.5 text-indigo-500" />
            <span className="font-sans text-gray-600 dark:text-gray-300 font-medium">{t("emails")}:</span>
            <span className="font-mono text-gray-900 dark:text-white font-bold">{emailsCount}</span>
          </div>
        </div>

        {/* Global Controls Partition */}
        <div className="flex items-center gap-2 border-l border-gray-200 dark:border-gray-800 pl-4 rtl:border-l-0 rtl:border-r rtl:pl-0 rtl:pr-4" id="global_toggles">
          {/* Language Toggle Button */}
          <button
            id="navbar_lang_btn"
            onClick={() => setLanguage(language === "ar" ? "en" : "ar")}
            className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-indigo-600 dark:hover:text-indigo-400 border border-transparent hover:border-gray-200 dark:hover:border-gray-700 transition cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
            title={language === "ar" ? "Switch to English" : "تحويل إلى العربية"}
          >
            <Languages className="h-4.5 w-4.5" />
            <span>{language === "ar" ? "EN" : "العربية"}</span>
          </button>

          {/* Theme Toggle Button */}
          <button
            id="navbar_theme_btn"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="p-2 rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-indigo-600 dark:hover:text-indigo-400 border border-transparent hover:border-gray-200 dark:hover:border-gray-700 transition cursor-pointer"
            title={theme === "dark" ? t("themeLight") : t("themeDark")}
          >
            {theme === "dark" ? (
              <Sun className="h-4.5 w-4.5" />
            ) : (
              <Moon className="h-4.5 w-4.5" />
            )}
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
                    <span className="text-[10px] font-bold text-gray-900 dark:text-white leading-tight block truncate max-w-[160px]" title={user.email || ""}>
                      {user.email || user.displayName}
                    </span>
                    <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 leading-none mt-1">
                      <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                      <span>{language === "ar" ? "قاعدة بيانات مستقلة مخصصة" : "Independent Database Active"}</span>
                    </span>
                  </div>
                  <button
                    id="navbar_logout_btn"
                    onClick={signOutUser}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition cursor-pointer"
                    title={language === "ar" ? "تسجيل الخروج" : "Sign Out"}
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  id="navbar_login_btn"
                  onClick={signInWithGoogle}
                  className="px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-xl text-xs font-bold border border-indigo-200/55 dark:border-indigo-900/50 flex items-center gap-1.5 cursor-pointer transition"
                  title={language === "ar" ? "مزامنة سحابية باستخدام جوجل" : "Cloud Sync via Google"}
                >
                  <CloudOff className="h-4 w-4 text-gray-400 animate-pulse" />
                  <span>{language === "ar" ? "ربط السحابة" : "Cloud Sync"}</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
