/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { useTheme } from "../contexts/ThemeContext";
import { useLanguage } from "../contexts/LanguageContext";
import {
  EYE_CARE_PRESETS,
  CustomAppearance,
  SavedCustomTheme,
  CornerRadiusPreset,
  computeContrastRatio,
  normalizeHex,
  loadSavedCustomThemes,
  persistSavedCustomThemes
} from "../services/themeEngine";
import {
  Palette,
  Eye,
  Sun,
  Moon,
  RotateCcw,
  Check,
  Sparkles,
  Bookmark as BookmarkIcon,
  Download,
  Upload,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  Plus
} from "lucide-react";

const ACCENT_SWATCHES = [
  { hex: "#4F46E5", labelAr: "نيلي هادئ", labelEn: "Indigo" },
  { hex: "#0F766E", labelAr: "تركواز طبي", labelEn: "Deep Teal" },
  { hex: "#15803D", labelAr: "أخضر غابات", labelEn: "Forest" },
  { hex: "#B45309", labelAr: "كهرماني دافئ", labelEn: "Warm Amber" },
  { hex: "#2563EB", labelAr: "أزرق واضح", labelEn: "Cobalt" },
  { hex: "#5E81AC", labelAr: "أزرق قطبي", labelEn: "Nord Blue" },
  { hex: "#9D174D", labelAr: "عنابي ناعم", labelEn: "Berry" },
  { hex: "#475569", labelAr: "رمادي صخري", labelEn: "Slate" }
];

interface ColorPickerFieldProps {
  label: string;
  hint: string;
  value: string;
  onChange: (hex: string) => void;
}

function ColorPickerField({ label, hint, value, onChange }: ColorPickerFieldProps) {
  return (
    <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
      <div className="min-w-0">
        <div className="text-xs font-bold text-gray-900 dark:text-white">{label}</div>
        <div className="text-[11px] text-gray-500 dark:text-gray-400 truncate">{hint}</div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <input
          type="text"
          dir="ltr"
          value={value}
          onChange={(e) => {
            const val = e.target.value;
            if (/^#[0-9a-fA-F]{6}$/.test(val)) {
              onChange(val.toUpperCase());
            } else {
              onChange(val);
            }
          }}
          onBlur={(e) => onChange(normalizeHex(e.target.value, value))}
          className="w-20 px-2 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-[11px] font-mono tabular-nums text-gray-800 dark:text-gray-200 text-center"
          aria-label={label}
        />
        <label className="relative h-9 w-11 rounded-lg border border-gray-300 dark:border-gray-700 overflow-hidden cursor-pointer shrink-0">
          <input
            type="color"
            value={normalizeHex(value, "#4F46E5")}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="absolute inset-0 h-full w-full opacity-0 cursor-pointer"
            aria-label={label}
          />
          <span
            className="block h-full w-full"
            style={{ backgroundColor: normalizeHex(value, "#4F46E5") }}
          />
        </label>
      </div>
    </div>
  );
}

export function AppearanceStudioPage() {
  const { appearance, updateAppearance, applyPreset, resetAppearance } = useTheme();
  const { language } = useLanguage();
  const isAr = language === "ar";

  const [savedThemes, setSavedThemes] = useState<SavedCustomTheme[]>(() => loadSavedCustomThemes());
  const [newThemeName, setNewThemeName] = useState("");
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const pageContrast = computeContrastRatio(appearance.textPrimary, appearance.pageBg);
  const surfaceContrast = computeContrastRatio(appearance.textPrimary, appearance.surfaceBg);
  const minContrast = Math.min(pageContrast, surfaceContrast);
  const isReadableContrast = minContrast >= 4.5;

  const handleAutoFixTextContrast = () => {
    const bgLight = computeContrastRatio("#111827", appearance.surfaceBg);
    const bgDark = computeContrastRatio("#F1F5F9", appearance.surfaceBg);
    const betterText = bgLight >= bgDark ? "#18181B" : "#F1F5F9";
    const betterMuted = bgLight >= bgDark ? "#52525B" : "#94A3B8";
    updateAppearance({
      textPrimary: betterText,
      textMuted: betterMuted,
      mode: bgLight >= bgDark ? "light" : "dark"
    });
    setStatusNotice(
      isAr
        ? "تم ضبط لون النص تلقائياً لأعلى تباين مريح للقراءة."
        : "Text contrast automatically adjusted for comfortable reading."
    );
  };

  const handleSaveThemeProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newThemeName.trim();
    if (!cleanName) return;

    const entry: SavedCustomTheme = {
      id: `theme-${Date.now()}`,
      name: cleanName,
      savedAt: new Date().toISOString(),
      settings: { ...appearance, enabled: true }
    };
    const next = [entry, ...savedThemes];
    setSavedThemes(next);
    persistSavedCustomThemes(next);
    setNewThemeName("");
    setStatusNotice(isAr ? `تم حفظ الثيم "${cleanName}".` : `Saved theme "${cleanName}".`);
  };

  const handleApplySavedTheme = (saved: SavedCustomTheme) => {
    updateAppearance({ ...saved.settings, enabled: true, presetId: saved.id });
    setStatusNotice(isAr ? `تم تطبيق "${saved.name}".` : `Applied "${saved.name}".`);
  };

  const handleDeleteSavedTheme = (id: string) => {
    const next = savedThemes.filter((t) => t.id !== id);
    setSavedThemes(next);
    persistSavedCustomThemes(next);
  };

  const handleExportTheme = () => {
    const payload: CustomAppearance = { ...appearance, enabled: true };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `workspace-theme-${appearance.presetId || "custom"}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportTheme = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed.pageBg === "string" && typeof parsed.surfaceBg === "string") {
        updateAppearance({
          mode: parsed.mode === "dark" ? "dark" : "light",
          pageBg: normalizeHex(parsed.pageBg, appearance.pageBg),
          surfaceBg: normalizeHex(parsed.surfaceBg, appearance.surfaceBg),
          sidebarBg: normalizeHex(parsed.sidebarBg || parsed.surfaceBg, appearance.sidebarBg),
          textPrimary: normalizeHex(parsed.textPrimary, appearance.textPrimary),
          textMuted: normalizeHex(parsed.textMuted || "#6B7280", appearance.textMuted),
          accentPrimary: normalizeHex(parsed.accentPrimary || "#4F46E5", appearance.accentPrimary),
          borderColor: normalizeHex(parsed.borderColor || "#E5E7EB", appearance.borderColor),
          warmthFilter: Number(parsed.warmthFilter ?? 0),
          dimFilter: Number(parsed.dimFilter ?? 0),
          fontSizeScale: Number(parsed.fontSizeScale ?? 100),
          cornerRadius: (["sharp", "medium", "soft"].includes(parsed.cornerRadius)
            ? parsed.cornerRadius
            : "medium") as CornerRadiusPreset,
          enabled: true,
          presetId: "imported"
        });
        setStatusNotice(isAr ? "تم استيراد وتطبيق ملف الألوان بنجاح." : "Theme JSON imported and applied.");
      } else {
        setStatusNotice(isAr ? "ملف الألوان غير صالح." : "Invalid theme JSON file.");
      }
    } catch {
      setStatusNotice(isAr ? "تعذر قراءة ملف JSON." : "Failed to parse JSON file.");
    } finally {
      if (importInputRef.current) importInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6 pb-10 max-w-6xl mx-auto" id="appearance_studio_page">
      {/* Header Bar */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
              <Palette className="h-5 w-5" />
            </div>
            <h1 className="text-lg font-extrabold text-gray-900 dark:text-white">
              {isAr ? "استوديو تخصيص الألوان وراحة العين" : "Theme & Eye-Comfort Studio"}
            </h1>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {isAr
              ? "غيّر ألوان الخلفيات والبطاقات والنصوص والأزرار، أو فعّل فلتر الضوء الدافئ وتدرجات القراءة المريحة لعينيك عبر كل صفحات البرنامج."
              : "Customize page backgrounds, cards, text, and accents or enable warm eye-care filters across the entire workspace."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-gray-100 dark:bg-gray-850 border border-gray-200 dark:border-gray-800">
            <button
              type="button"
              onClick={() => updateAppearance({ mode: "light" })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition ${
                appearance.mode === "light"
                  ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>{isAr ? "نهاري" : "Light"}</span>
            </button>
            <button
              type="button"
              onClick={() => updateAppearance({ mode: "dark" })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition ${
                appearance.mode === "dark"
                  ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-500 hover:text-gray-800"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>{isAr ? "ليلي" : "Dark"}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportTheme}
            className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:bg-gray-50 text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? "تصدير الثيم" : "Export"}</span>
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:bg-gray-50 text-xs font-bold text-gray-700 dark:text-gray-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{isAr ? "استيراد" : "Import"}</span>
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportTheme}
            className="hidden"
          />

          <button
            id="btn_reset_appearance_defaults"
            type="button"
            onClick={() => {
              resetAppearance();
              setStatusNotice(isAr ? "تمت استعادة الألوان الافتراضية." : "Default colors restored.");
            }}
            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isAr ? "استعادة الافتراضي" : "Reset"}</span>
          </button>
        </div>
      </div>

      {statusNotice && (
        <div className="px-4 py-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 text-xs font-semibold text-indigo-800 dark:text-indigo-200 flex items-center justify-between">
          <span>{statusNotice}</span>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="text-indigo-500 hover:text-indigo-700 cursor-pointer px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Section 1: Curated Eye-Comfort Presets */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            <Eye className="h-4 w-4 text-indigo-600" />
            <span>{isAr ? "قوالب مخصصة لراحة العين (تطبيق فوري بضغطة واحدة)" : "Eye-Comfort Presets"}</span>
          </h2>
          <span className="text-xs text-gray-500">
            {isAr ? `${EYE_CARE_PRESETS.length} ثيمات مدروسة` : `${EYE_CARE_PRESETS.length} curated palettes`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {EYE_CARE_PRESETS.map((preset) => {
            const isSelected =
              appearance.presetId === preset.id &&
              (preset.id !== "default-crisp" || !appearance.enabled);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  applyPreset(preset);
                  setStatusNotice(
                    isAr ? `تم تفعيل قالب "${preset.nameAr}".` : `Activated "${preset.nameEn}".`
                  );
                }}
                className={`text-start p-4 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-3 ${
                  isSelected
                    ? "border-indigo-600 ring-2 ring-indigo-500/25 bg-white dark:bg-gray-900"
                    : "border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-indigo-300"
                }`}
              >
                <div className="space-y-2 w-full">
                  {/* Live mini color strip */}
                  <div
                    className="h-14 rounded-xl border p-2 flex items-center justify-between"
                    style={{
                      backgroundColor: preset.settings.pageBg,
                      borderColor: preset.settings.borderColor
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-7 w-4 rounded"
                        style={{ backgroundColor: preset.settings.sidebarBg }}
                      />
                      <span
                        className="h-7 w-12 rounded border"
                        style={{
                          backgroundColor: preset.settings.surfaceBg,
                          borderColor: preset.settings.borderColor
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span
                        className="h-4 w-4 rounded-full"
                        style={{ backgroundColor: preset.settings.textPrimary }}
                      />
                      <span
                        className="h-5 w-8 rounded-md"
                        style={{ backgroundColor: preset.settings.accentPrimary }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-gray-900 dark:text-white">
                      {isAr ? preset.nameAr : preset.nameEn}
                    </span>
                    {isSelected && <Check className="h-4 w-4 text-indigo-600 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                    {isAr ? preset.descriptionAr : preset.descriptionEn}
                  </p>
                </div>

                <div className="text-[10px] font-mono tabular-nums text-gray-400 flex items-center gap-2">
                  <span>{preset.settings.mode === "dark" ? (isAr ? "داكن" : "Dark") : isAr ? "فاتح" : "Light"}</span>
                  <span>·</span>
                  <span>
                    {isAr ? `دفء ${preset.settings.warmthFilter}%` : `Warmth ${preset.settings.warmthFilter}%`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Granular Color Pickers + Live Mini Preview & Contrast Guard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 7 Individual Color Pickers */}
        <div className="lg:col-span-7 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Palette className="h-4 w-4 text-indigo-600" />
              <span>{isAr ? "تعديل ألوان كل جزء يدوياً" : "Custom Element Colors"}</span>
            </h2>
            <span className="text-[11px] text-gray-500">
              {isAr ? "يتطبق فوراً على جميع الصفحات" : "Applies live globally"}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <ColorPickerField
              label={isAr ? "خلفية الصفحات" : "Page Background"}
              hint={isAr ? "الخلفية العامة لمساحة العمل" : "Main workspace canvas"}
              value={appearance.pageBg}
              onChange={(hex) => updateAppearance({ pageBg: hex })}
            />
            <ColorPickerField
              label={isAr ? "خلفية البطاقات والنوافذ" : "Cards & Panels"}
              hint={isAr ? "لون الكروت والجداول والنماذج" : "Cards, tables, and modals"}
              value={appearance.surfaceBg}
              onChange={(hex) => updateAppearance({ surfaceBg: hex })}
            />
            <ColorPickerField
              label={isAr ? "القائمة الجانبية والشريط العلوي" : "Sidebar & Header"}
              hint={isAr ? "شريط التنقل والقائمة" : "Navigation chrome"}
              value={appearance.sidebarBg}
              onChange={(hex) => updateAppearance({ sidebarBg: hex })}
            />
            <ColorPickerField
              label={isAr ? "لون النصوص الرئيسية" : "Primary Text"}
              hint={isAr ? "العناوين والمحتوى الأساسي" : "Headings and body text"}
              value={appearance.textPrimary}
              onChange={(hex) => updateAppearance({ textPrimary: hex })}
            />
            <ColorPickerField
              label={isAr ? "لون النصوص الفرعية" : "Muted Text"}
              hint={isAr ? "الوصف والتواريخ والروابط الفرعية" : "Descriptions & metadata"}
              value={appearance.textMuted}
              onChange={(hex) => updateAppearance({ textMuted: hex })}
            />
            <ColorPickerField
              label={isAr ? "لون الحدود والفواصل" : "Borders & Dividers"}
              hint={isAr ? "الخطوط الفاصلة حول البطاقات" : "Card & input hairlines"}
              value={appearance.borderColor}
              onChange={(hex) => updateAppearance({ borderColor: hex })}
            />
          </div>

          {/* Primary Accent Color + Calm Swatches */}
          <div className="pt-2 space-y-2.5 border-t border-gray-100 dark:border-gray-800">
            <ColorPickerField
              label={isAr ? "اللون التفاعلي الرئيسي (الأزرار والتركيز)" : "Primary Accent Color"}
              hint={isAr ? "لون الأزرار الرئيسية والتبويبات النشطة" : "Buttons, active states, links"}
              value={appearance.accentPrimary}
              onChange={(hex) => updateAppearance({ accentPrimary: hex })}
            />
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-semibold text-gray-500">
                {isAr ? "درجات هادئة مقترحة:" : "Calm Swatches:"}
              </span>
              {ACCENT_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => updateAppearance({ accentPrimary: sw.hex })}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                    normalizeHex(appearance.accentPrimary) === sw.hex
                      ? "border-gray-900 dark:border-white bg-gray-100 dark:bg-gray-800"
                      : "border-gray-200 dark:border-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: sw.hex }} />
                  <span>{isAr ? sw.labelAr : sw.labelEn}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Eye-Comfort Sliders + Live Preview + Contrast Readability Check */}
        <div className="lg:col-span-5 space-y-5">
          {/* Eye Comfort Controls */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <Sliders className="h-4 w-4 text-indigo-600" />
              <span>{isAr ? "فلاتر راحة العين والقراءة" : "Eye-Comfort & Reading Filters"}</span>
            </h2>

            <div className="space-y-3.5">
              {/* Blue-light warmth filter */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-200">
                    {isAr ? "فلتر الضوء الأزرق (الدفء الليلي)" : "Blue-Light Warmth Filter"}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-indigo-600">
                    {appearance.warmthFilter}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={45}
                  value={appearance.warmthFilter}
                  onChange={(e) => updateAppearance({ warmthFilter: Number(e.target.value) })}
                  className="w-full accent-amber-600 cursor-pointer"
                />
              </div>

              {/* Brightness dimness */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-200">
                    {isAr ? "تخفيف السطوع الحاد للشاشة" : "Glare Dimming Filter"}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-indigo-600">
                    {appearance.dimFilter}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  value={appearance.dimFilter}
                  onChange={(e) => updateAppearance({ dimFilter: Number(e.target.value) })}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              {/* Font size scale */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-200">
                    {isAr ? "مقياس حجم الخط والوضوح" : "Reading Text Scale"}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-indigo-600">
                    {appearance.fontSizeScale}%
                  </span>
                </div>
                <input
                  type="range"
                  min={90}
                  max={115}
                  step={1}
                  value={appearance.fontSizeScale}
                  onChange={(e) => updateAppearance({ fontSizeScale: Number(e.target.value) })}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>

              {/* Corner radius selector */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs font-bold text-gray-800 dark:text-gray-200">
                  {isAr ? "استدارة الزوايا" : "Corner Style"}
                </span>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-gray-100 dark:bg-gray-850 border border-gray-200 dark:border-gray-800">
                  {(
                    [
                      { id: "sharp", ar: "حاد", en: "Crisp" },
                      { id: "medium", ar: "متوازن", en: "Balanced" },
                      { id: "soft", ar: "ناعم", en: "Soft" }
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => updateAppearance({ cornerRadius: r.id })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition ${
                        appearance.cornerRadius === r.id
                          ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
                          : "text-gray-500"
                      }`}
                    >
                      {isAr ? r.ar : r.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Live Preview & WCAG Contrast Card */}
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-gray-900 dark:text-white">
                {isAr ? "معاينة فورية وفحص راحة التباين" : "Live Preview & Contrast Health"}
              </h3>
              <span
                className={`text-[11px] font-mono tabular-nums font-bold flex items-center gap-1 ${
                  isReadableContrast ? "text-emerald-600" : "text-amber-600"
                }`}
              >
                {isReadableContrast ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                <span>{minContrast}:1</span>
              </span>
            </div>

            {/* Mini preview simulation */}
            <div
              className="rounded-xl border p-3.5 space-y-3"
              style={{
                backgroundColor: appearance.pageBg,
                borderColor: appearance.borderColor,
                color: appearance.textPrimary
              }}
            >
              <div
                className="flex items-center justify-between px-3 py-2 rounded-lg border"
                style={{
                  backgroundColor: appearance.sidebarBg,
                  borderColor: appearance.borderColor
                }}
              >
                <span className="text-xs font-bold" style={{ color: appearance.textPrimary }}>
                  {isAr ? "شريط العنوان والقائمة" : "Workspace Header"}
                </span>
                <span
                  className="px-2.5 py-1 rounded-md text-[10px] font-bold text-white"
                  style={{ backgroundColor: appearance.accentPrimary }}
                >
                  {isAr ? "إجراء رئيسي" : "Primary"}
                </span>
              </div>

              <div
                className="p-3 rounded-lg border space-y-1.5"
                style={{
                  backgroundColor: appearance.surfaceBg,
                  borderColor: appearance.borderColor
                }}
              >
                <div className="flex items-center gap-2">
                  <BookmarkIcon className="h-3.5 w-3.5" style={{ color: appearance.accentPrimary }} />
                  <span className="text-xs font-bold" style={{ color: appearance.textPrimary }}>
                    {isAr ? "نموذج بطاقة رابط محفوظ" : "Saved Bookmark Card Sample"}
                  </span>
                </div>
                <p className="text-[11px]" style={{ color: appearance.textMuted }}>
                  {isAr
                    ? "هذا النص يوضح شكل القراءة اليومية مع ألوانك المختارة وتأثيرها على العين."
                    : "Preview of secondary description text contrast on your card surface."}
                </p>
              </div>
            </div>

            {!isReadableContrast && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2 text-xs">
                <span className="text-amber-900 dark:text-amber-200 font-semibold">
                  {isAr
                    ? "التباين منخفض وقد يرهق العين أثناء القراءة."
                    : "Low text contrast detected."}
                </span>
                <button
                  type="button"
                  onClick={handleAutoFixTextContrast}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                >
                  {isAr ? "تحسين تلقائي" : "Auto-Fix"}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Saved Custom User Themes */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <span>{isAr ? "ثيماتي المخصصة المحفوظة" : "My Saved Color Profiles"}</span>
          </h2>

          <form onSubmit={handleSaveThemeProfile} className="flex items-center gap-2">
            <input
              type="text"
              value={newThemeName}
              onChange={(e) => setNewThemeName(e.target.value)}
              placeholder={isAr ? "اسم الثيم (مثال: مريح للقراءة الليلية)" : "Theme name..."}
              className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs text-gray-900 dark:text-white w-56"
            />
            <button
              type="submit"
              disabled={!newThemeName.trim()}
              className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? "حفظ الألوان الحالية" : "Save Current"}</span>
            </button>
          </form>
        </div>

        {savedThemes.length === 0 ? (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            {isAr
              ? "بعد ضبط ألوانك المفضلة أعلاه، اكتب اسماً واحفظها هنا للتبديل بينها في أي وقت."
              : "Adjust your palette above and save named profiles here to switch anytime."}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {savedThemes.map((st) => (
              <div
                key={st.id}
                className="p-3.5 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="h-3.5 w-3.5 rounded border border-gray-300" style={{ backgroundColor: st.settings.pageBg }} />
                    <span className="h-3.5 w-3.5 rounded border border-gray-300" style={{ backgroundColor: st.settings.surfaceBg }} />
                    <span className="h-3.5 w-3.5 rounded" style={{ backgroundColor: st.settings.accentPrimary }} />
                    <span className="text-xs font-bold text-gray-900 dark:text-white truncate">{st.name}</span>
                  </div>
                  <div className="text-[10px] font-mono tabular-nums text-gray-400">
                    {st.settings.mode} · {isAr ? `دفء ${st.settings.warmthFilter}%` : `Warmth ${st.settings.warmthFilter}%`}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleApplySavedTheme(st)}
                    className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold cursor-pointer"
                  >
                    {isAr ? "تطبيق" : "Apply"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedTheme(st.id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                    aria-label={isAr ? "حذف الثيم" : "Delete theme"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
