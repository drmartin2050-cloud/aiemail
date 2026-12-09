/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from "react";
import { AIPrompt } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import {
  SystemPromptKey,
  getAllSystemPromptsWithState,
  saveSystemPromptOverride,
  resetSystemPromptOverride,
  resetAllSystemPromptOverrides
} from "../services/promptRegistry";
import { createZipBlob, ZipSourceEntry } from "../services/zipBuilder";
import {
  Code2,
  Download,
  Copy,
  Check,
  Sparkles,
  RotateCcw,
  Save,
  Search,
  FileCode2,
  Archive,
  CheckCircle2
} from "lucide-react";

const RAW_PROJECT_FILES = import.meta.glob(
  [
    "/index.html",
    "/package.json",
    "/vite.config.ts",
    "/tsconfig.json",
    "/wrangler.jsonc",
    "/metadata.json",
    "/server.ts",
    "/worker.ts",
    "/src/**/*.ts",
    "/src/**/*.tsx",
    "/src/**/*.css"
  ],
  { query: "?raw", import: "default", eager: true }
) as Record<string, string>;

interface CodeAndPromptsStudioPageProps {
  prompts: AIPrompt[];
  onNavigateToPromptsBank: () => void;
}

export function CodeAndPromptsStudioPage({
  prompts,
  onNavigateToPromptsBank
}: CodeAndPromptsStudioPageProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";

  const [activeTab, setActiveTab] = useState<"files" | "prompts">("files");
  const [fileFilter, setFileFilter] = useState("");

  const filePaths = useMemo(() => {
    return Object.keys(RAW_PROJECT_FILES)
      .filter((p) => !p.toLowerCase().includes(".env"))
      .sort((a, b) => a.localeCompare(b));
  }, []);

  const filteredFilePaths = useMemo(() => {
    const q = fileFilter.trim().toLowerCase();
    if (!q) return filePaths;
    return filePaths.filter((p) => p.toLowerCase().includes(q));
  }, [filePaths, fileFilter]);

  const [selectedFile, setSelectedFile] = useState<string>(() => filePaths[0] || "/src/App.tsx");
  const [editedContentMap, setEditedContentMap] = useState<Record<string, string>>({});
  const [editMode, setEditMode] = useState(false);
  const [copiedFile, setCopiedFile] = useState(false);

  const activeFileContent =
    editedContentMap[selectedFile] !== undefined
      ? editedContentMap[selectedFile]
      : RAW_PROJECT_FILES[selectedFile] || "";

  // System Prompts editor state
  const [promptItems, setPromptItems] = useState(() => getAllSystemPromptsWithState());
  const [promptDrafts, setPromptDrafts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const item of getAllSystemPromptsWithState()) {
      initial[item.key] = item.currentPrompt;
    }
    return initial;
  });
  const [studioNotice, setStudioNotice] = useState<string | null>(null);

  useEffect(() => {
    const fresh = getAllSystemPromptsWithState();
    setPromptItems(fresh);
  }, []);

  const showToast = (msg: string) => {
    setStudioNotice(msg);
    setTimeout(() => {
      setStudioNotice((curr) => (curr === msg ? null : curr));
    }, 3500);
  };

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadSingleFile = () => {
    const name = selectedFile.split("/").pop() || "source.txt";
    const blob = new Blob([activeFileContent], { type: "text/plain;charset=utf-8" });
    triggerDownload(blob, name);
    showToast(isAr ? `تم تحميل الملف: ${name}` : `Downloaded ${name}`);
  };

  const handleDownloadFullProjectZip = () => {
    const entries: ZipSourceEntry[] = filePaths.map((fp) => ({
      path: fp.replace(/^\/+/, ""),
      content: editedContentMap[fp] !== undefined ? editedContentMap[fp] : RAW_PROJECT_FILES[fp]
    }));

    // Include active customized system prompts & user prompt bank inside export bundle
    entries.push({
      path: "prompts-export/system-prompts.json",
      content: JSON.stringify(getAllSystemPromptsWithState(), null, 2)
    });
    entries.push({
      path: "prompts-export/user-prompts-bank.json",
      content: JSON.stringify(prompts, null, 2)
    });

    const zipBlob = createZipBlob(entries);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(zipBlob, `smart-manager-full-source-${stamp}.zip`);
    showToast(
      isAr
        ? `تم تجهيز وتحميل كامل كود البرنامج (${entries.length} ملف) بصيغة ZIP!`
        : `Downloaded complete source package (${entries.length} files) as ZIP!`
    );
  };

  const handleCopyFile = async () => {
    await navigator.clipboard.writeText(activeFileContent);
    setCopiedFile(true);
    setTimeout(() => setCopiedFile(false), 1800);
  };

  const handleSaveSystemPrompt = (key: SystemPromptKey) => {
    const text = promptDrafts[key] || "";
    saveSystemPromptOverride(key, text);
    const updated = getAllSystemPromptsWithState();
    setPromptItems(updated);
    showToast(
      isAr
        ? "تم حفظ تعديل البرومبت وسيتم استخدامه فوراً مع الذكاء الاصطناعي."
        : "Saved prompt override. Active immediately in AI service."
    );
  };

  const handleResetSinglePrompt = (key: SystemPromptKey) => {
    resetSystemPromptOverride(key);
    const updated = getAllSystemPromptsWithState();
    setPromptItems(updated);
    const resetItem = updated.find((p) => p.key === key);
    if (resetItem) {
      setPromptDrafts((prev) => ({ ...prev, [key]: resetItem.defaultPrompt }));
    }
    showToast(isAr ? "تمت استعادة البرومبت الأصلي." : "Restored default prompt.");
  };

  const handleResetAllPrompts = () => {
    resetAllSystemPromptOverrides();
    const updated = getAllSystemPromptsWithState();
    setPromptItems(updated);
    const drafts: Record<string, string> = {};
    for (const item of updated) {
      drafts[item.key] = item.defaultPrompt;
    }
    setPromptDrafts(drafts);
    showToast(isAr ? "تمت استعادة جميع برومبتات النظام الافتراضية." : "Reset all system prompts.");
  };

  const handleDownloadAllPromptsJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      systemPrompts: getAllSystemPromptsWithState(),
      userPromptsBank: prompts
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    triggerDownload(blob, `smart-manager-prompts-${new Date().toISOString().slice(0, 10)}.json`);
    showToast(isAr ? "تم تحميل ملف البرومبتات JSON." : "Downloaded prompts JSON.");
  };

  return (
    <div className="space-y-6" id="code_and_prompts_studio_page">
      {/* Header Banner */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-sm">
            <Code2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white font-sans">
              {isAr ? "استوديو كود البرنامج والبرومبتات والتحميل" : "Source Code, Prompts Studio & Download"}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {isAr
                ? `استعرض جميع ملفات الكود (${filePaths.length} ملف)، عدّل برومبتات الذكاء مباشرة، أو نزّل البرنامج بالكامل كـ ZIP.`
                : `Browse all ${filePaths.length} source files, edit live AI system prompts, or download the full app as ZIP.`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            id="btn_download_full_program_zip"
            type="button"
            onClick={handleDownloadFullProjectZip}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-2 shadow-md shadow-emerald-600/20 cursor-pointer transition"
          >
            <Archive className="h-4 w-4" />
            <span>{isAr ? "تحميل كل كود البرنامج (.zip)" : "Download Full Source (.zip)"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadAllPromptsJson}
            className="px-3.5 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? "تحميل البرومبتات JSON" : "Download Prompts"}</span>
          </button>
        </div>
      </div>

      {studioNotice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{studioNotice}</span>
        </div>
      )}

      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          id="studio_tab_files"
          type="button"
          onClick={() => setActiveTab("files")}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 border cursor-pointer transition ${
            activeTab === "files"
              ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
              : "bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800"
          }`}
        >
          <FileCode2 className="h-4 w-4" />
          <span>{isAr ? `ملفات كود البرنامج (${filePaths.length})` : `Program Source Files (${filePaths.length})`}</span>
        </button>

        <button
          id="studio_tab_prompts"
          type="button"
          onClick={() => setActiveTab("prompts")}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 border cursor-pointer transition ${
            activeTab === "prompts"
              ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
              : "bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-800"
          }`}
        >
          <Sparkles className="h-4 w-4" />
          <span>{isAr ? `تعديل برومبتات الذكاء (${promptItems.length})` : `AI System Prompts (${promptItems.length})`}</span>
        </button>
      </div>

      {activeTab === "files" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* File Explorer Column */}
          <div className="lg:col-span-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-3 flex flex-col max-h-[680px]">
            <div className="relative mb-3">
              <Search className="h-3.5 w-3.5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={fileFilter}
                onChange={(e) => setFileFilter(e.target.value)}
                placeholder={isAr ? "ابحث عن ملف..." : "Filter source files..."}
                className="w-full pr-9 pl-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 text-xs"
              />
            </div>

            <div className="overflow-y-auto space-y-1 flex-1" dir="ltr">
              {filteredFilePaths.map((fp) => {
                const isSelected = fp === selectedFile;
                const isModified = editedContentMap[fp] !== undefined;
                return (
                  <button
                    key={fp}
                    type="button"
                    onClick={() => setSelectedFile(fp)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-[11px] font-mono flex items-center justify-between gap-2 transition cursor-pointer ${
                      isSelected
                        ? "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold"
                        : "text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/60"
                    }`}
                  >
                    <span className="truncate">{fp.replace(/^\//, "")}</span>
                    {isModified && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[9px] shrink-0">
                        edited
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Code Viewer / Scratch Editor Column */}
          <div className="lg:col-span-8 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden flex flex-col max-h-[680px]">
            <div className="p-3.5 border-b border-gray-100 dark:border-gray-800 flex flex-wrap items-center justify-between gap-2 bg-gray-50/70 dark:bg-gray-950/60">
              <span dir="ltr" className="text-xs font-mono font-bold text-gray-900 dark:text-white truncate">
                {selectedFile.replace(/^\//, "")}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setEditMode((v) => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                    editMode
                      ? "bg-amber-600 text-white border-amber-600"
                      : "bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700"
                  }`}
                >
                  {editMode ? (isAr ? "وضع التعديل مفعّل" : "Editing Mode") : isAr ? "تعديل نسخة للتحميل" : "Edit Copy"}
                </button>

                {editedContentMap[selectedFile] !== undefined && (
                  <button
                    type="button"
                    onClick={() =>
                      setEditedContentMap((prev) => {
                        const next = { ...prev };
                        delete next[selectedFile];
                        return next;
                      })
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300 cursor-pointer"
                  >
                    {isAr ? "استرجاع الأصل" : "Revert"}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyFile}
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1 cursor-pointer"
                >
                  {copiedFile ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedFile ? (isAr ? "تم النسخ" : "Copied") : isAr ? "نسخ" : "Copy"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSingleFile}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isAr ? "تحميل الملف" : "Download File"}</span>
                </button>
              </div>
            </div>

            {editMode ? (
              <textarea
                dir="ltr"
                value={activeFileContent}
                onChange={(e) =>
                  setEditedContentMap((prev) => ({ ...prev, [selectedFile]: e.target.value }))
                }
                spellCheck={false}
                className="flex-1 w-full p-4 font-mono text-xs leading-relaxed bg-gray-950 text-emerald-300 focus:outline-none resize-none min-h-[540px]"
              />
            ) : (
              <pre
                dir="ltr"
                className="flex-1 p-4 font-mono text-xs leading-relaxed overflow-auto bg-gray-950 text-gray-100 min-h-[540px]"
              >
                {activeFileContent}
              </pre>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-gray-600 dark:text-gray-300">
              {isAr
                ? "أي تعديل تحفظه هنا يتم تطبيقه فوراً على برومبتات الذكاء الاصطناعي داخل البرنامج، ويدخل معك في ملف ZIP عند التحميل."
                : "Edits saved here take effect immediately in the AI engine and are included in ZIP downloads."}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onNavigateToPromptsBank}
                className="px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-xs font-bold cursor-pointer"
              >
                {isAr ? `بنك برومبتات المستخدم (${prompts.length})` : `User Prompts Bank (${prompts.length})`}
              </button>
              <button
                type="button"
                onClick={handleResetAllPrompts}
                className="px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{isAr ? "استعادة كل الافتراضي" : "Reset All Defaults"}</span>
              </button>
            </div>
          </div>

          {promptItems.map((item) => (
            <div
              key={item.key}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-extrabold text-gray-900 dark:text-white">
                      {isAr ? item.titleAr : item.titleEn}
                    </h3>
                    {item.isCustomized && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                        {isAr ? "معدّل" : "Customized"}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    {isAr ? item.descriptionAr : item.descriptionEn}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1.5 flex-wrap" dir="ltr">
                    {item.usedInFiles.map((uf) => (
                      <span
                        key={uf}
                        className="px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-[10px] font-mono text-gray-600 dark:text-gray-300"
                      >
                        {uf}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleResetSinglePrompt(item.key)}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{isAr ? "افتراضي" : "Reset"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveSystemPrompt(item.key)}
                    className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>{isAr ? "حفظ البرومبت" : "Save Prompt"}</span>
                  </button>
                </div>
              </div>

              <textarea
                dir="ltr"
                rows={7}
                value={promptDrafts[item.key] ?? item.currentPrompt}
                onChange={(e) =>
                  setPromptDrafts((prev) => ({ ...prev, [item.key]: e.target.value }))
                }
                className="w-full p-3.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 font-mono text-xs text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
