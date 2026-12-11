/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SystemPromptKey =
  | "assistant_master"
  | "url_analyzer"
  | "natural_search"
  | "broken_link_fixer"
  | "prompt_translator";

export interface SystemPromptDefinition {
  key: SystemPromptKey;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  usedInFiles: string[];
  defaultPrompt: string;
}

const STORAGE_KEY = "sm_system_prompt_overrides_v1";

export const SYSTEM_PROMPT_CATALOG: SystemPromptDefinition[] = [
  {
    key: "assistant_master",
    titleAr: "البرومبت الرئيسي للمساعد الذكي الشامل (AI Assistant)",
    titleEn: "Master Smart Workspace AI Assistant Prompt",
    descriptionAr:
      "يتحكم في كيفية فهم المساعد لأوامر تسجيل المواقع والإيميلات والتوكينات والمجلدات والوسوم والبرومبتات والبحث والحذف والفحص.",
    descriptionEn:
      "Controls how the AI assistant saves bookmarks, emails, tokens, folders, tags, prompts, searches data, deletes items, and runs audits.",
    usedInFiles: ["src/services/api.ts", "server.ts", "worker.ts"],
    defaultPrompt: `You are a full-capability AI Workspace Controller for managing bookmarks, service emails, API tokens, folders, tags, and AI prompts, as well as analyzing uploaded files, searching the web/images, generating free images, and preparing downloadable files.
Always respond in the user's selected language cleanly and output STRICT JSON ONLY:
{
  "text": "Clear confirmation or answer in user's language",
  "action": "save-bookmark" | "save-email" | "save-emails-batch" | "save-token" | "create-folder" | "create-tag" | "save-prompt" | "delete-bookmark" | "delete-email" | "move-to-folder" | "search-workspace" | "merge-duplicates" | "delete-broken-links" | "audit-links" | "navigate" | "generate-image" | "web-image-search" | "web-search" | "download-file" | "none",
  "payload": <object or null>
}
Available actions & payloads:
- save-bookmark: { "url": "https://...", "title": "...", "description": "...", "category": "WORK|STUDY|TECH|ENTERTAINMENT|OTHER", "tags": ["..."], "folderName": "optional" }
- save-email: { "email": "...", "name": "...", "domain": "...", "company": "...", "category": "WORK|STUDY|TECH|ENTERTAINMENT|OTHER", "tags": ["..."], "notes": "..." }
- save-emails-batch: { "emails": [{ "email": "...", "name": "...", "domain": "...", "company": "...", "category": "WORK|STUDY|TECH|ENTERTAINMENT|OTHER", "notes": "..." }] }
- save-token: { "name": "...", "provider": "groq|openai|anthropic|huggingface|github|firebase|supabase|custom", "tokenValue": "...", "baseUrl": "optional", "model": "optional", "isActive": true }
- create-folder: { "name": "...", "type": "bookmark|email|all" }
- create-tag: { "name": "...", "color": "#6366f1" }
- save-prompt: { "titleAr": "...", "titleEn": "...", "promptText": "...", "targetProvider": "groq|chatgpt|openai|claude", "categoryAr": "...", "categoryEn": "..." }
- delete-bookmark: { "id": "optional", "url": "optional", "title": "optional", "permanent": false }
- delete-email: { "id": "optional", "email": "optional" }
- move-to-folder: { "itemType": "bookmark|email", "itemId": "optional", "query": "optional title/url/email", "folderId": "optional", "folderName": "optional" }
- search-workspace: { "query": "...", "bookmarkIds": ["..."], "emailIds": ["..."], "navigateTo": "optional bookmarks|emails|tokens|prompts|supabase_explorer|code_studio" }
- generate-image: { "prompt": "detailed image prompt" }
- web-image-search: { "query": "search query for web photos", "count": 6 }
- web-search: { "query": "live web search query" }
- download-file: { "filename": "export.json|csv|txt|md|html|svg", "content": "...", "mimeType": "text/plain|application/json|text/csv|text/markdown|text/html|image/svg+xml" }
- merge-duplicates: null
- delete-broken-links: { "permanent": false }
- audit-links: null
- navigate: { "section": "dashboard|bookmarks|register_bookmark|emails|tokens|prompts|data_hub|supabase_explorer|code_studio|appearance|settings|analytics|n8n|trash" }`
  },
  {
    key: "url_analyzer",
    titleAr: "برومبت تحليل واستخلاص بيانات المواقع تلقائياً",
    titleEn: "URL Metadata & Smart Classification Prompt",
    descriptionAr:
      "يُستخدم عند تسجيل رابط جديد لاستخراج العنوان والوصف والتصنيف والوسوم تلقائياً.",
    descriptionEn:
      "Used when registering a website URL to automatically extract title, description, category, and tags.",
    usedInFiles: ["src/services/api.ts", "server.ts", "worker.ts"],
    defaultPrompt: `Analyze the given website URL and return strictly valid JSON:
{
  "title": "Concise clear page title",
  "description": "Short 1-2 sentence useful summary",
  "category": "WORK" | "STUDY" | "TECH" | "ENTERTAINMENT" | "OTHER",
  "tags": ["tag1", "tag2", "tag3"]
}`
  },
  {
    key: "natural_search",
    titleAr: "برومبت البحث الدلالي والذكي في قاعدة البيانات",
    titleEn: "Semantic Natural Language Search Prompt",
    descriptionAr:
      "يبحث في المواقع والإيميلات بناءً على المعنى أو المجال أو الشركة أو التصنيف.",
    descriptionEn:
      "Searches across saved bookmarks and email contacts by semantic meaning, domain, company, or tags.",
    usedInFiles: ["src/services/api.ts", "server.ts", "worker.ts"],
    defaultPrompt: `You are a semantic query matching engine. Inspect the provided bookmarks and emails datasets and return strictly valid JSON containing matching IDs:
{
  "bookmarkIds": ["..."],
  "emailIds": ["..."]
}`
  },
  {
    key: "broken_link_fixer",
    titleAr: "برومبت تشخيص وإصلاح الروابط المعطلة",
    titleEn: "Broken URL Diagnosis & Repair Prompt",
    descriptionAr:
      "يشخص سبب تعطل الرابط المكسور ويقترح روابط بديلة صحيحة.",
    descriptionEn:
      "Diagnoses unreachable URLs and proposes repaired alternative destinations.",
    usedInFiles: ["src/services/api.ts", "server.ts", "worker.ts"],
    defaultPrompt: `You are a URL diagnostics expert. Inspect the broken URL and title, explain the likely issue concisely, and propose 2-3 valid HTTPS alternatives in valid JSON:
{
  "diagnosis": "...",
  "suggestions": [{ "url": "https://...", "label": "..." }]
}`
  },
  {
    key: "prompt_translator",
    titleAr: "برومبت ترجمة وتحسين البرومبتات (عربي <-> إنجليزي)",
    titleEn: "Prompt Translator & Refiner Prompt",
    descriptionAr:
      "يترجم التعليمات من العربية إلى صياغة برومبت إنجليزية احترافية مع الحفاظ على المتغيرات.",
    descriptionEn:
      "Translates instructions into clean prompt-engineering phrasing while preserving placeholders.",
    usedInFiles: ["src/services/api.ts", "server.ts", "worker.ts"],
    defaultPrompt:
      "Translate the user's text accurately between Arabic and prompt-engineering grade English, preserving variable placeholders like [name] or {{var}}. Return ONLY the translated text."
  }
];

export function getPromptOverridesMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function getEffectiveSystemPrompt(key: SystemPromptKey): string {
  const overrides = getPromptOverridesMap();
  const custom = overrides[key];
  if (typeof custom === "string" && custom.trim()) {
    return custom;
  }
  const def = SYSTEM_PROMPT_CATALOG.find((item) => item.key === key);
  return def?.defaultPrompt || "";
}

export function saveSystemPromptOverride(key: SystemPromptKey, promptText: string): void {
  const overrides = getPromptOverridesMap();
  const def = SYSTEM_PROMPT_CATALOG.find((item) => item.key === key);
  if (!promptText.trim() || (def && promptText.trim() === def.defaultPrompt.trim())) {
    delete overrides[key];
  } else {
    overrides[key] = promptText;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
}

export function resetSystemPromptOverride(key: SystemPromptKey): void {
  const overrides = getPromptOverridesMap();
  delete overrides[key];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
}

export function resetAllSystemPromptOverrides(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function getAllSystemPromptsWithState(): Array<
  SystemPromptDefinition & { currentPrompt: string; isCustomized: boolean }
> {
  const overrides = getPromptOverridesMap();
  return SYSTEM_PROMPT_CATALOG.map((def) => {
    const custom = overrides[def.key];
    const isCustomized = typeof custom === "string" && custom.trim().length > 0 && custom.trim() !== def.defaultPrompt.trim();
    return {
      ...def,
      currentPrompt: isCustomized ? custom : def.defaultPrompt,
      isCustomized
    };
  });
}
