/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { useLanguage } from "../../contexts/LanguageContext";
import { BookMarked, Link2, Mail, KeyRound, Sparkles } from "lucide-react";

interface RegistrationsTabsProps {
  activeSection: string;
  onSelectSection: (section: string) => void;
  bookmarksCount: number;
  emailsCount: number;
  tokensCount: number;
  promptsCount: number;
}

export const REGISTRATION_SECTION_IDS = new Set([
  "bookmarks",
  "register_bookmark",
  "emails",
  "tokens",
  "prompts"
]);

export function RegistrationsTabs({
  activeSection,
  onSelectSection,
  bookmarksCount,
  emailsCount,
  tokensCount,
  promptsCount
}: RegistrationsTabsProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";

  const tabs = [
    {
      id: "bookmarks",
      label: isAr ? "المواقع المحفوظة" : "Saved Websites",
      count: bookmarksCount,
      icon: BookMarked
    },
    {
      id: "register_bookmark",
      label: isAr ? "تسجيل موقع جديد" : "Register Website",
      icon: Link2
    },
    {
      id: "emails",
      label: isAr ? "تسجيل الإيميلات" : "Register Emails",
      count: emailsCount,
      icon: Mail
    },
    {
      id: "tokens",
      label: isAr ? "سجل التوكينات" : "Tokens Registry",
      count: tokensCount,
      icon: KeyRound
    },
    {
      id: "prompts",
      label: isAr ? "سجل البرومبتات" : "Prompts Bank",
      count: promptsCount,
      icon: Sparkles
    }
  ];

  return (
    <div
      id="registrations_scoped_tabs"
      className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-2 shadow-sm flex flex-wrap items-center gap-1.5"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeSection === tab.id;
        return (
          <button
            key={tab.id}
            id={`reg_tab_${tab.id}`}
            type="button"
            onClick={() => onSelectSection(tab.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              isActive
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
