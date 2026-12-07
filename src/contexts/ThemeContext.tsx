/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  CustomAppearance,
  AppearancePreset,
  DEFAULT_APPEARANCE,
  EYE_CARE_PRESETS,
  loadSavedAppearance,
  persistAppearance,
  applyAppearanceToDocument
} from "../services/themeEngine";

type ThemeType = "light" | "dark" | "system";

interface ThemeContextProps {
  theme: ThemeType;
  setTheme: (t: ThemeType) => void;
  appearance: CustomAppearance;
  updateAppearance: (patch: Partial<CustomAppearance>) => void;
  applyPreset: (preset: AppearancePreset) => void;
  resetAppearance: () => void;
}

const ThemeContext = createContext<ThemeContextProps | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeType>(() => {
    const saved = localStorage.getItem("sm_theme");
    return (saved as ThemeType) || "system";
  });

  const [appearance, setAppearance] = useState<CustomAppearance>(() => loadSavedAppearance());

  const setTheme = useCallback((t: ThemeType) => {
    setThemeState(t);
    localStorage.setItem("sm_theme", t);

    setAppearance((prev) => {
      if (!prev.enabled) return prev;
      const resolvedMode: "light" | "dark" =
        t === "system"
          ? window.matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light"
          : t;
      if (prev.mode === resolvedMode) return prev;
      const targetPresetId = resolvedMode === "dark" ? "midnight-slate" : "default-crisp";
      const targetPreset = EYE_CARE_PRESETS.find((p) => p.id === targetPresetId);
      const next: CustomAppearance = targetPreset
        ? {
            ...targetPreset.settings,
            presetId: targetPreset.id,
            enabled: targetPreset.id !== "default-crisp" || prev.warmthFilter > 0 || prev.dimFilter > 0,
            accentPrimary: prev.accentPrimary,
            warmthFilter: prev.warmthFilter,
            dimFilter: prev.dimFilter,
            fontSizeScale: prev.fontSizeScale,
            cornerRadius: prev.cornerRadius
          }
        : { ...prev, mode: resolvedMode };
      persistAppearance(next);
      return next;
    });
  }, []);

  const updateAppearance = useCallback((patch: Partial<CustomAppearance>) => {
    setAppearance((prev) => {
      const next: CustomAppearance = {
        ...prev,
        ...patch,
        enabled: patch.enabled !== undefined ? patch.enabled : true,
        presetId: patch.presetId ?? "custom"
      };
      persistAppearance(next);
      if (patch.mode && (patch.mode === "light" || patch.mode === "dark")) {
        setThemeState(patch.mode);
        localStorage.setItem("sm_theme", patch.mode);
      }
      return next;
    });
  }, []);

  const applyPreset = useCallback((preset: AppearancePreset) => {
    const isDefault =
      preset.id === "default-crisp" &&
      preset.settings.warmthFilter === 0 &&
      preset.settings.dimFilter === 0;

    const next: CustomAppearance = {
      ...preset.settings,
      presetId: preset.id,
      enabled: !isDefault
    };
    setAppearance(next);
    persistAppearance(next);
    setThemeState(preset.settings.mode);
    localStorage.setItem("sm_theme", preset.settings.mode);
  }, []);

  const resetAppearance = useCallback(() => {
    setAppearance(DEFAULT_APPEARANCE);
    persistAppearance(DEFAULT_APPEARANCE);
    setThemeState("light");
    localStorage.setItem("sm_theme", "light");
  }, []);

  useEffect(() => {
    const root = window.document.documentElement;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      root.classList.remove("light", "dark");
      if (appearance.enabled) {
        root.classList.add(appearance.mode);
      } else if (theme === "dark") {
        root.classList.add("dark");
      } else if (theme === "light") {
        root.classList.add("light");
      } else {
        if (mediaQuery.matches) {
          root.classList.add("dark");
        } else {
          root.classList.add("light");
        }
      }
      applyAppearanceToDocument(appearance);
    };

    applyTheme();

    if (theme === "system" && !appearance.enabled) {
      const listener = () => applyTheme();
      mediaQuery.addEventListener("change", listener);
      return () => mediaQuery.removeEventListener("change", listener);
    }
  }, [theme, appearance]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        appearance,
        updateAppearance,
        applyPreset,
        resetAppearance
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be wrapped inside a <ThemeProvider /> namespace.");
  }
  return context;
}
