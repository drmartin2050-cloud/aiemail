/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from "react";
import ar_translations from "../locales/ar.json";
import en_translations from "../locales/en.json";

type LanguageType = "ar" | "en";

interface LanguageContextProps {
  language: LanguageType;
  setLanguage: (lang: LanguageType) => void;
  t: (key: string) => string;
  dir: "rtl" | "ltr";
}

const LanguageContext = createContext<LanguageContextProps | undefined>(undefined);

const dictionaries = {
  ar: ar_translations,
  en: en_translations
};

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageType>(() => {
    const saved = localStorage.getItem("sm_lang");
    return (saved as LanguageType) || "ar"; // Default to Arabic as requested!
  });

  const setLanguage = (lang: LanguageType) => {
    setLanguageState(lang);
    localStorage.setItem("sm_lang", lang);
  };

  const dir = language === "ar" ? "rtl" : "ltr";

  // Translate helper mapping keys
  const t = (key: string): string => {
    try {
      const dict = dictionaries[language];
      const parts = key.split(".");
      let current: any = dict;

      for (const part of parts) {
        if (current[part] === undefined) {
          // If fallback translation is missing, look in English dictionary
          const fallbackDict = dictionaries["en"];
          let fallbackCurrent: any = fallbackDict;
          for (const fPart of parts) {
            fallbackCurrent = fallbackCurrent?.[fPart];
          }
          return fallbackCurrent || key;
        }
        current = current[part];
      }

      return current || key;
    } catch {
      return key;
    }
  };

  useEffect(() => {
    // Sync document element attributes
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, dir }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be wrapped inside a <LanguageProvider /> namespace.");
  }
  return context;
}
