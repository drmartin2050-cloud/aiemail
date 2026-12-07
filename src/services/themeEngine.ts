/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CornerRadiusPreset = "sharp" | "medium" | "soft";

export interface CustomAppearance {
  presetId: string;
  mode: "light" | "dark";
  enabled: boolean;
  pageBg: string;
  surfaceBg: string;
  sidebarBg: string;
  textPrimary: string;
  textMuted: string;
  accentPrimary: string;
  borderColor: string;
  warmthFilter: number; // 0..45
  dimFilter: number; // 0..25
  fontSizeScale: number; // 90..115
  cornerRadius: CornerRadiusPreset;
}

export interface AppearancePreset {
  id: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  settings: Omit<CustomAppearance, "presetId" | "enabled">;
}

export interface SavedCustomTheme {
  id: string;
  name: string;
  savedAt: string;
  settings: CustomAppearance;
}

export const DEFAULT_APPEARANCE: CustomAppearance = {
  presetId: "default-crisp",
  mode: "light",
  enabled: false,
  pageBg: "#F9FAFB",
  surfaceBg: "#FFFFFF",
  sidebarBg: "#FFFFFF",
  textPrimary: "#111827",
  textMuted: "#6B7280",
  accentPrimary: "#4F46E5",
  borderColor: "#E5E7EB",
  warmthFilter: 0,
  dimFilter: 0,
  fontSizeScale: 100,
  cornerRadius: "medium"
};

export const EYE_CARE_PRESETS: AppearancePreset[] = [
  {
    id: "default-crisp",
    nameAr: "الافتراضي الواضح",
    nameEn: "Default Crisp",
    descriptionAr: "الألوان القياسية الواضحة للبرنامج",
    descriptionEn: "Clean standard workspace palette",
    settings: {
      mode: "light",
      pageBg: "#F9FAFB",
      surfaceBg: "#FFFFFF",
      sidebarBg: "#FFFFFF",
      textPrimary: "#111827",
      textMuted: "#6B7280",
      accentPrimary: "#4F46E5",
      borderColor: "#E5E7EB",
      warmthFilter: 0,
      dimFilter: 0,
      fontSizeScale: 100,
      cornerRadius: "medium"
    }
  },
  {
    id: "warm-paper",
    nameAr: "ورق دافئ مريح للعين",
    nameEn: "Warm Paper Eye-Care",
    descriptionAr: "خلفية ورقية كريمية دافئة تقلل وهج الشاشة أثناء القراءة الطويلة",
    descriptionEn: "Soft warm paper background reducing blue glare for long reading",
    settings: {
      mode: "light",
      pageBg: "#F6F0E4",
      surfaceBg: "#FCF9F2",
      sidebarBg: "#EFE6D5",
      textPrimary: "#2D241E",
      textMuted: "#6E5F52",
      accentPrimary: "#B45309",
      borderColor: "#DFD3BE",
      warmthFilter: 12,
      dimFilter: 2,
      fontSizeScale: 102,
      cornerRadius: "soft"
    }
  },
  {
    id: "soft-sage",
    nameAr: "أخضر حكيم هادئ",
    nameEn: "Soft Sage Calm",
    descriptionAr: "درجات خضراء طبيعية مريحة لأعصاب العين والتركيز",
    descriptionEn: "Nature-inspired sage tones easing eye fatigue",
    settings: {
      mode: "light",
      pageBg: "#EEF4F0",
      surfaceBg: "#F8FBF9",
      sidebarBg: "#E4EDE7",
      textPrimary: "#182821",
      textMuted: "#4E685B",
      accentPrimary: "#0F766E",
      borderColor: "#CFE0D6",
      warmthFilter: 6,
      dimFilter: 2,
      fontSizeScale: 100,
      cornerRadius: "medium"
    }
  },
  {
    id: "nordic-mist",
    nameAr: "ضباب شمالي هادئ",
    nameEn: "Nordic Mist",
    descriptionAr: "رمادي مزرق ناعم يخفف السطوع الأبيض الحاد نهاراً",
    descriptionEn: "Low-glare cool mist canvas for bright daytime rooms",
    settings: {
      mode: "light",
      pageBg: "#ECEFF4",
      surfaceBg: "#F7F9FC",
      sidebarBg: "#E5E9F0",
      textPrimary: "#2E3440",
      textMuted: "#5E6778",
      accentPrimary: "#3B6EA5",
      borderColor: "#D8DEE9",
      warmthFilter: 4,
      dimFilter: 4,
      fontSizeScale: 100,
      cornerRadius: "medium"
    }
  },
  {
    id: "midnight-slate",
    nameAr: "ليلي سلات متوازن",
    nameEn: "Midnight Slate Dark",
    descriptionAr: "وضع داكن مريح بدون أسود حاد مع تباين متوازن للقراءة",
    descriptionEn: "Balanced dark slate avoiding harsh pure-black contrast",
    settings: {
      mode: "dark",
      pageBg: "#0F172A",
      surfaceBg: "#1E293B",
      sidebarBg: "#131C31",
      textPrimary: "#E2E8F0",
      textMuted: "#94A3B8",
      accentPrimary: "#6366F1",
      borderColor: "#334155",
      warmthFilter: 6,
      dimFilter: 0,
      fontSizeScale: 100,
      cornerRadius: "medium"
    }
  },
  {
    id: "warm-espresso",
    nameAr: "إسبريسو ليلي دافئ",
    nameEn: "Warm Espresso Night",
    descriptionAr: "وضع ليلي خالٍ من الضوء الأزرق المجهد للعين قبل النوم",
    descriptionEn: "Zero-blue-glare warm dark mode for late night work",
    settings: {
      mode: "dark",
      pageBg: "#171311",
      surfaceBg: "#231D1A",
      sidebarBg: "#1C1714",
      textPrimary: "#EFE6DC",
      textMuted: "#B8A99A",
      accentPrimary: "#D97706",
      borderColor: "#382F29",
      warmthFilter: 18,
      dimFilter: 4,
      fontSizeScale: 102,
      cornerRadius: "soft"
    }
  },
  {
    id: "deep-forest",
    nameAr: "ليل الغابة العميق",
    nameEn: "Deep Forest Night",
    descriptionAr: "داكن زمردي هادئ مخصص لجلسات البرمجة والعمل الطويلة",
    descriptionEn: "Calm emerald dark theme built for long coding & research sessions",
    settings: {
      mode: "dark",
      pageBg: "#0D1814",
      surfaceBg: "#15251F",
      sidebarBg: "#101E19",
      textPrimary: "#DFECE5",
      textMuted: "#8CA89B",
      accentPrimary: "#10B981",
      borderColor: "#233B31",
      warmthFilter: 8,
      dimFilter: 0,
      fontSizeScale: 100,
      cornerRadius: "medium"
    }
  },
  {
    id: "nord-polar",
    nameAr: "الليل القطبي الناعم",
    nameEn: "Nord Polar Night",
    descriptionAr: "رمادي فحمي ناعم منخفض التباين لإراحة العين الحساسة للضوء",
    descriptionEn: "Low-fatigue soft charcoal theme for light-sensitive eyes",
    settings: {
      mode: "dark",
      pageBg: "#242933",
      surfaceBg: "#2E3440",
      sidebarBg: "#282D37",
      textPrimary: "#ECEFF4",
      textMuted: "#A5B0C2",
      accentPrimary: "#5E81AC",
      borderColor: "#3B4252",
      warmthFilter: 5,
      dimFilter: 2,
      fontSizeScale: 100,
      cornerRadius: "medium"
    }
  }
];

const STORAGE_KEY = "sm_custom_appearance_v1";
const SAVED_THEMES_KEY = "sm_saved_custom_themes_v1";

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function normalizeHex(hex: string, fallback: string = "#4F46E5"): string {
  const clean = String(hex || "").trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const r = clean[1];
    const g = clean[2];
    const b = clean[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHex(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function mixColors(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const w = clamp(weightB, 0, 1);
  const r = Math.round(a.r * (1 - w) + b.r * w);
  const g = Math.round(a.g * (1 - w) + b.g * w);
  const bl = Math.round(a.b * (1 - w) + b.b * w);
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${bl.toString(16).padStart(2, "0")}`.toUpperCase();
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function computeContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

export function loadSavedAppearance(): CustomAppearance {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_APPEARANCE,
      ...parsed,
      pageBg: normalizeHex(parsed?.pageBg, DEFAULT_APPEARANCE.pageBg),
      surfaceBg: normalizeHex(parsed?.surfaceBg, DEFAULT_APPEARANCE.surfaceBg),
      sidebarBg: normalizeHex(parsed?.sidebarBg, DEFAULT_APPEARANCE.sidebarBg),
      textPrimary: normalizeHex(parsed?.textPrimary, DEFAULT_APPEARANCE.textPrimary),
      textMuted: normalizeHex(parsed?.textMuted, DEFAULT_APPEARANCE.textMuted),
      accentPrimary: normalizeHex(parsed?.accentPrimary, DEFAULT_APPEARANCE.accentPrimary),
      borderColor: normalizeHex(parsed?.borderColor, DEFAULT_APPEARANCE.borderColor),
      warmthFilter: clamp(Number(parsed?.warmthFilter ?? 0), 0, 45),
      dimFilter: clamp(Number(parsed?.dimFilter ?? 0), 0, 25),
      fontSizeScale: clamp(Number(parsed?.fontSizeScale ?? 100), 90, 115)
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function persistAppearance(settings: CustomAppearance): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedCustomThemes(): SavedCustomTheme[] {
  try {
    const raw = localStorage.getItem(SAVED_THEMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedCustomThemes(list: SavedCustomTheme[]): void {
  try {
    localStorage.setItem(SAVED_THEMES_KEY, JSON.stringify(list));
  } catch {
    // Ignore
  }
}

export function applyAppearanceToDocument(settings: CustomAppearance): void {
  const root = document.documentElement;

  const isCustomActive =
    settings.enabled ||
    settings.warmthFilter > 0 ||
    settings.dimFilter > 0 ||
    settings.fontSizeScale !== 100 ||
    settings.cornerRadius !== "medium";

  if (settings.enabled) {
    root.setAttribute("data-sm-custom-theme", "true");
    root.setAttribute("data-sm-mode", settings.mode);
  } else {
    root.removeAttribute("data-sm-custom-theme");
    root.removeAttribute("data-sm-mode");
  }

  root.setAttribute("data-sm-radius", settings.cornerRadius || "medium");

  // Always update eye-comfort filter CSS variables
  root.style.setProperty("--sm-warmth-opacity", String(clamp(settings.warmthFilter, 0, 45) / 100));
  root.style.setProperty("--sm-dim-opacity", String(clamp(settings.dimFilter, 0, 25) / 100));
  root.style.setProperty("--sm-font-scale", `${clamp(settings.fontSizeScale, 90, 115)}%`);
  root.style.fontSize = `${clamp(settings.fontSizeScale, 90, 115)}%`;

  const indigoKeys = [
    "--color-indigo-50",
    "--color-indigo-100",
    "--color-indigo-200",
    "--color-indigo-300",
    "--color-indigo-400",
    "--color-indigo-500",
    "--color-indigo-600",
    "--color-indigo-700",
    "--color-indigo-800",
    "--color-indigo-900",
    "--color-indigo-950"
  ];

  if (!settings.enabled) {
    [
      "--sm-page-bg",
      "--sm-surface-bg",
      "--sm-surface-subtle",
      "--sm-sidebar-bg",
      "--sm-text-primary",
      "--sm-text-muted",
      "--sm-border",
      "--sm-accent",
      "--sm-accent-hover",
      "--sm-accent-soft",
      ...indigoKeys
    ].forEach((prop) => root.style.removeProperty(prop));
    if (!isCustomActive) {
      root.style.fontSize = "";
    }
    return;
  }

  const accent = normalizeHex(settings.accentPrimary, "#4F46E5");
  const isDark = settings.mode === "dark";
  const subtleSurface = mixColors(settings.surfaceBg, settings.pageBg, 0.55);

  root.style.setProperty("--sm-page-bg", normalizeHex(settings.pageBg));
  root.style.setProperty("--sm-surface-bg", normalizeHex(settings.surfaceBg));
  root.style.setProperty("--sm-surface-subtle", subtleSurface);
  root.style.setProperty("--sm-sidebar-bg", normalizeHex(settings.sidebarBg));
  root.style.setProperty("--sm-text-primary", normalizeHex(settings.textPrimary));
  root.style.setProperty("--sm-text-muted", normalizeHex(settings.textMuted));
  root.style.setProperty("--sm-border", normalizeHex(settings.borderColor));
  root.style.setProperty("--sm-accent", accent);
  root.style.setProperty("--sm-accent-hover", mixColors(accent, "#000000", 0.14));
  root.style.setProperty("--sm-accent-soft", mixColors(accent, settings.surfaceBg, isDark ? 0.78 : 0.88));

  // Generate dynamic indigo scale from user's chosen accentPrimary so all interactive components adapt seamlessly
  root.style.setProperty("--color-indigo-50", mixColors(accent, isDark ? "#0F172A" : "#FFFFFF", 0.9));
  root.style.setProperty("--color-indigo-100", mixColors(accent, isDark ? "#0F172A" : "#FFFFFF", 0.8));
  root.style.setProperty("--color-indigo-200", mixColors(accent, "#FFFFFF", 0.65));
  root.style.setProperty("--color-indigo-300", mixColors(accent, "#FFFFFF", 0.45));
  root.style.setProperty("--color-indigo-400", mixColors(accent, "#FFFFFF", 0.22));
  root.style.setProperty("--color-indigo-500", mixColors(accent, "#FFFFFF", 0.08));
  root.style.setProperty("--color-indigo-600", accent);
  root.style.setProperty("--color-indigo-700", mixColors(accent, "#000000", 0.16));
  root.style.setProperty("--color-indigo-800", mixColors(accent, "#000000", 0.3));
  root.style.setProperty("--color-indigo-900", mixColors(accent, "#000000", 0.45));
  root.style.setProperty("--color-indigo-950", mixColors(accent, settings.surfaceBg, isDark ? 0.75 : 0.86));
}
