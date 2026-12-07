/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { ApiToken, ApiTokenEnvironment, ApiTokenProvider } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import { AIService } from "../services/api";
import { trackedFetch } from "../services/telemetry";
import {
  KeyRound,
  Plus,
  Search,
  Eye,
  EyeOff,
  Copy,
  Check,
  Edit3,
  Trash2,
  Star,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Zap,
  ExternalLink,
  Save,
  X,
  CheckCircle2,
  Globe
} from "lucide-react";

interface TokensVaultPageProps {
  tokens: ApiToken[];
  onSaveToken: (
    t: Omit<ApiToken, "id" | "createdAt" | "updatedAt" | "userId"> & {
      id?: string;
      createdAt?: string;
    }
  ) => Promise<any>;
  onDeleteToken: (id: string) => Promise<void>;
}

const PROVIDER_META: Record<
  ApiTokenProvider,
  {
    label: string;
    defaultBaseUrl: string;
    defaultModel: string;
    badgeClass: string;
    keysPortalUrl: string;
  }
> = {
  groq: {
    label: "Groq Cloud AI",
    defaultBaseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "openai/gpt-oss-120b",
    badgeClass: "bg-orange-100 text-orange-700 dark:bg-orange-950/50 dark:text-orange-300",
    keysPortalUrl: "https://console.groq.com/keys"
  },
  openai: {
    label: "OpenAI API",
    defaultBaseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    badgeClass: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
    keysPortalUrl: "https://platform.openai.com/api-keys"
  },
  anthropic: {
    label: "Anthropic Claude",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-3-5-sonnet-latest",
    badgeClass: "bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
    keysPortalUrl: "https://console.anthropic.com/settings/keys"
  },
  huggingface: {
    label: "Hugging Face",
    defaultBaseUrl: "https://huggingface.co/api",
    defaultModel: "",
    badgeClass: "bg-yellow-100 text-yellow-800 dark:bg-yellow-950/50 dark:text-yellow-300",
    keysPortalUrl: "https://huggingface.co/settings/tokens"
  },
  github: {
    label: "GitHub Token",
    defaultBaseUrl: "https://api.github.com",
    defaultModel: "",
    badgeClass: "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200",
    keysPortalUrl: "https://github.com/settings/tokens"
  },
  firebase: {
    label: "Firebase Key",
    defaultBaseUrl: "https://firestore.googleapis.com",
    defaultModel: "",
    badgeClass: "bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
    keysPortalUrl: "https://console.firebase.google.com/"
  },
  supabase: {
    label: "Supabase DB",
    defaultBaseUrl: "https://YOUR_PROJECT.supabase.co",
    defaultModel: "postgres",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
    keysPortalUrl: "https://supabase.com/dashboard/project/_/settings/api"
  },
  custom: {
    label: "Custom API",
    defaultBaseUrl: "",
    defaultModel: "",
    badgeClass: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300",
    keysPortalUrl: ""
  }
};

function maskSecret(val: unknown): string {
  const s = String(val ?? "").trim();
  if (!s) return "••••••••";
  if (s.length <= 8) return "••••••••";
  return `${s.slice(0, 4)}••••••••••••${s.slice(-4)}`;
}

export function TokensVaultPage({ tokens, onSaveToken, onDeleteToken }: TokensVaultPageProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";

  const [serverHealth, setServerHealth] = useState<{
    groqConfigured: boolean;
    serverEnvConfigured: boolean;
    defaultModel?: string;
  } | null>(null);

  // Form states
  const [isFormOpen, setIsFormOpen] = useState(tokens.length === 0);
  const [editingToken, setEditingToken] = useState<ApiToken | null>(null);
  const [name, setName] = useState("");
  const [provider, setProvider] = useState<ApiTokenProvider>("groq");
  const [tokenValue, setTokenValue] = useState("");
  const [showFormSecret, setShowFormSecret] = useState(false);
  const [baseUrl, setBaseUrl] = useState(PROVIDER_META.groq.defaultBaseUrl);
  const [model, setModel] = useState(PROVIDER_META.groq.defaultModel);
  const [environment, setEnvironment] = useState<ApiTokenEnvironment>("production");
  const [notes, setNotes] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // List UI states
  const [searchQuery, setSearchQuery] = useState("");
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 4000);
  };

  const refreshHealth = async () => {
    const activeGroq = localStorage.getItem("sm_active_groq_token")?.trim() || "";
    try {
      const headers: Record<string, string> = {};
      if (activeGroq) headers["x-groq-api-key"] = activeGroq;
      const res = await trackedFetch("/api/health", { headers }, "system");
      const ct = res.headers.get("content-type") || "";
      if (res.ok && ct.includes("application/json")) {
        const data = await res.json();
        setServerHealth({
          groqConfigured: Boolean(data.groqConfigured),
          serverEnvConfigured: Boolean(data.serverEnvConfigured),
          defaultModel: data.defaultModel
        });
        return;
      }
    } catch {
      // Fallback below when backend /api/health is unavailable
    }
    setServerHealth({
      groqConfigured: Boolean(activeGroq),
      serverEnvConfigured: false,
      defaultModel: "openai/gpt-oss-120b"
    });
  };

  useEffect(() => {
    refreshHealth();
  }, [tokens]);

  const resetForm = () => {
    setEditingToken(null);
    setName("");
    setProvider("groq");
    setTokenValue("");
    setShowFormSecret(false);
    setBaseUrl(PROVIDER_META.groq.defaultBaseUrl);
    setModel(PROVIDER_META.groq.defaultModel);
    setEnvironment("production");
    setNotes("");
    setIsActive(true);
    setFormError("");
  };

  const handleProviderChange = (next: ApiTokenProvider) => {
    setProvider(next);
    if (!editingToken) {
      setBaseUrl(PROVIDER_META[next].defaultBaseUrl);
      setModel(PROVIDER_META[next].defaultModel);
      setIsActive(next === "groq");
    }
  };

  const handleEditClick = (tok: ApiToken) => {
    setEditingToken(tok);
    setName(tok.name);
    setProvider(tok.provider);
    setTokenValue(tok.tokenValue);
    setShowFormSecret(false);
    setBaseUrl(tok.baseUrl || PROVIDER_META[tok.provider].defaultBaseUrl);
    setModel(tok.model || "");
    setEnvironment(tok.environment);
    setNotes(tok.notes || "");
    setIsActive(tok.isActive);
    setFormError("");
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (!name.trim()) {
      setFormError(isAr ? "يرجى كتابة اسم تعريفي للتوكن." : "Please provide a token name.");
      return;
    }
    if (!tokenValue.trim()) {
      setFormError(isAr ? "يرجى إدخال قيمة التوكن أو مفتاح API." : "Token or API key value is required.");
      return;
    }

    setSubmitting(true);
    try {
      await onSaveToken({
        id: editingToken?.id,
        createdAt: editingToken?.createdAt,
        name: name.trim(),
        provider,
        tokenValue: tokenValue.trim(),
        baseUrl: baseUrl.trim() || undefined,
        model: model.trim() || undefined,
        environment,
        notes: notes.trim() || undefined,
        isActive: provider === "groq" ? isActive : Boolean(editingToken?.isActive ?? false),
        favorite: editingToken?.favorite ?? false,
        lastVerifiedAt: editingToken?.tokenValue === tokenValue.trim() ? editingToken.lastVerifiedAt : undefined,
        verifiedStatus: editingToken?.tokenValue === tokenValue.trim() ? editingToken.verifiedStatus : "untested",
        verifiedDetail: editingToken?.tokenValue === tokenValue.trim() ? editingToken.verifiedDetail : undefined
      });
      showToast(
        editingToken
          ? isAr
            ? "تم تحديث بيانات التوكن بنجاح!"
            : "Token updated successfully!"
          : isAr
          ? "تم تسجيل التوكن في السجل بنجاح!"
          : "API Token registered successfully!"
      );
      resetForm();
      setIsFormOpen(false);
    } catch (err: any) {
      setFormError(err?.message || "Failed to save token");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyLive = async (tok: ApiToken) => {
    setVerifyingId(tok.id);
    try {
      const result = await AIService.verifyApiToken({
        provider: tok.provider,
        tokenValue: tok.tokenValue,
        baseUrl: tok.baseUrl
      });
      await onSaveToken({
        ...tok,
        verifiedStatus: result.valid ? "valid" : "invalid",
        verifiedDetail: result.detail,
        lastVerifiedAt: result.checkedAt || new Date().toISOString()
      });
      showToast(
        result.valid
          ? isAr
            ? `✅ التوكن صالح ويعمل: ${result.detail}`
            : `✅ Token valid: ${result.detail}`
          : isAr
          ? `⚠️ فشل التحقق: ${result.detail}`
          : `⚠️ Verification failed: ${result.detail}`
      );
    } catch (err: any) {
      showToast(err?.message || "Verification error");
    } finally {
      setVerifyingId(null);
    }
  };

  const handleToggleGroqActive = async (tok: ApiToken) => {
    await onSaveToken({
      ...tok,
      isActive: !tok.isActive
    });
    showToast(
      !tok.isActive
        ? isAr
          ? `⚡ تم تفعيل "${tok.name}" لتشغيل ذكاء Groq في التطبيق!`
          : `⚡ Activated "${tok.name}" for Groq AI across the app!`
        : isAr
        ? `تم إيقاف التفعيل المخصص للخزنة.`
        : `Deactivated vault override.`
    );
  };

  const handleCopySecret = async (tok: ApiToken) => {
    try {
      await navigator.clipboard.writeText(tok.tokenValue);
      setCopiedId(tok.id);
      setTimeout(() => setCopiedId((prev) => (prev === tok.id ? null : prev)), 2000);
      showToast(isAr ? "تم نسخ المفتاح إلى الحافظة." : "Token copied to clipboard.");
    } catch {
      showToast(isAr ? "تعذر النسخ التلقائي." : "Copy failed.");
    }
  };

  const activeGroqToken = tokens.find((t) => t.provider === "groq" && t.isActive);
  const validTokensCount = tokens.filter((t) => t.verifiedStatus === "valid").length;

  const filteredTokens = tokens.filter((t) => {
    const prov = String(t?.provider || "custom").toLowerCase();
    const matchProvider = providerFilter === "all" || prov === providerFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchQuery =
      !q ||
      String(t?.name || "").toLowerCase().includes(q) ||
      prov.includes(q) ||
      String(t?.model || "").toLowerCase().includes(q) ||
      String(t?.baseUrl || "").toLowerCase().includes(q) ||
      String(t?.notes || "").toLowerCase().includes(q);
    return matchProvider && matchQuery;
  });

  return (
    <div className="space-y-6 pb-10" id="tokens_vault_page_root">
      {toastMsg && (
        <div className="fixed bottom-6 left-6 z-50 px-4 py-3 rounded-2xl bg-slate-900 border border-indigo-500/40 text-white text-xs font-sans shadow-2xl flex items-center gap-2 max-w-sm">
          <KeyRound className="w-4 h-4 text-orange-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Hero Header */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-orange-950/60 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-orange-500/15 border border-orange-400/30 text-xs font-bold text-orange-300">
            <Zap className="w-3.5 h-3.5" />
            <span>{isAr ? "سجل التوكينات ومفاتيح API + محرك Groq" : "Tokens & API Keys Registry + Groq Engine"}</span>
          </div>
          <h1 className="text-2xl font-extrabold font-sans tracking-tight">
            {isAr ? "خزنة تسجيل وإدارة مفاتيح API والتوكينات" : "API Keys & Access Tokens Registry"}
          </h1>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed font-sans">
            {isAr
              ? "سجل واحفظ كافة مفاتيح API والتوكينات الخاصة بك (Groq، OpenAI، Claude، GitHub، Hugging Face، وغيرها)، اختبر صلاحيتها فعلياً عبر الخادم، وفعّل مفتاح Groq مباشرة لتشغيل الذكاء الاصطناعي في التطبيق."
              : "Store, organize, verify live upstream validity, and manage API keys and developer tokens across Groq, OpenAI, GitHub, Hugging Face, and custom endpoints."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <a
            href="https://console.groq.com/keys"
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <span>{isAr ? "إنشاء مفتاح Groq مجاني" : "Get Groq API Key"}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={() => {
              if (isFormOpen && !editingToken) {
                setIsFormOpen(false);
              } else {
                resetForm();
                setIsFormOpen(true);
              }
            }}
            className="px-4 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-orange-500/20 transition"
          >
            <Plus className="w-4 h-4" />
            <span>{isAr ? "إضافة توكن / API جديد" : "Register New Token"}</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>{isAr ? "حالة محرك الذكاء (Groq)" : "Groq AI Engine Status"}</span>
            {serverHealth?.groqConfigured ? (
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-500" />
            )}
          </div>
          <p className="text-sm font-extrabold text-gray-900 dark:text-white">
            {activeGroqToken
              ? isAr
                ? `مفعّل من السجل (${activeGroqToken.name})`
                : `Active via Vault (${activeGroqToken.name})`
              : serverHealth?.serverEnvConfigured
              ? isAr
                ? "مفعّل من متغيرات الخادم (GROQ_API_KEY)"
                : "Active via Server GROQ_API_KEY"
              : isAr
              ? "بانتظار تسجيل وتفعيل مفتاح Groq"
              : "Awaiting Groq API Key"}
          </p>
          <p className="text-[11px] text-gray-400 mt-1 font-mono">
            Model: {serverHealth?.defaultModel || "openai/gpt-oss-120b"}
          </p>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>{isAr ? "إجمالي التوكينات المسجلة" : "Total Registered Tokens"}</span>
            <KeyRound className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-2xl font-bold font-mono text-gray-900 dark:text-white">{tokens.length}</p>
          <p className="text-[11px] text-gray-400 mt-1">
            {isAr ? "مشفّرة ومخزنة في حسابك الشخصي" : "Isolated to your personal workspace"}
          </p>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>{isAr ? "توكينات تم التحقق من عملها" : "Verified Active Keys"}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold font-mono text-gray-900 dark:text-white">{validTokensCount}</p>
          <p className="text-[11px] text-gray-400 mt-1">
            {isAr ? "فحص اتصال حقيقي عبر الخادم" : "Live server-side upstream verification"}
          </p>
        </div>
      </div>

      {/* Add / Edit Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 shadow-sm space-y-4"
          id="token_registry_form"
        >
          <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-800">
            <h2 className="text-sm font-extrabold text-gray-900 dark:text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-orange-500" />
              <span>
                {editingToken
                  ? isAr
                    ? "تعديل التوكن المسجل"
                    : "Edit Registered Token"
                  : isAr
                  ? "تسجيل مفتاح API أو توكن جديد"
                  : "Register New API Key or Token"}
              </span>
            </h2>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 font-semibold">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-gray-700 dark:text-gray-300 block">
                {isAr ? "اسم التوكن / المشروع *" : "Token Name / Label *"}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isAr ? "مثال: مفتاح Groq الرئيسي" : "e.g. Groq Production Key"}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-gray-700 dark:text-gray-300 block">
                {isAr ? "المزوّد / المنصة *" : "Provider / Platform *"}
              </label>
              <select
                value={provider}
                onChange={(e) => handleProviderChange(e.target.value as ApiTokenProvider)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
              >
                {(Object.keys(PROVIDER_META) as ApiTokenProvider[]).map((provKey) => (
                  <option key={provKey} value={provKey}>
                    {PROVIDER_META[provKey].label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-gray-700 dark:text-gray-300 block">
                {isAr ? "بيئة التشغيل" : "Environment"}
              </label>
              <select
                value={environment}
                onChange={(e) => setEnvironment(e.target.value as ApiTokenEnvironment)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 cursor-pointer"
              >
                <option value="production">{isAr ? "الإنتاج (Production)" : "Production"}</option>
                <option value="development">{isAr ? "التطوير (Development)" : "Development"}</option>
                <option value="testing">{isAr ? "الاختبار (Testing)" : "Testing"}</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <label className="font-bold text-gray-700 dark:text-gray-300 block">
              {isAr ? "قيمة التوكن / مفتاح API *" : "Secret Token / API Key *"}
            </label>
            <div className="relative">
              <input
                type={showFormSecret ? "text" : "password"}
                dir="ltr"
                value={tokenValue}
                onChange={(e) => setTokenValue(e.target.value)}
                placeholder={provider === "groq" ? "gsk_..." : "Paste secret token or API key..."}
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <button
                type="button"
                onClick={() => setShowFormSecret((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 dark:hover:text-white cursor-pointer"
                title={showFormSecret ? "Hide" : "Reveal"}
              >
                {showFormSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-gray-700 dark:text-gray-300 block">
                {isAr ? "رابط النقطة الأساسية (Base URL - اختياري)" : "API Base URL (Optional)"}
              </label>
              <input
                type="text"
                dir="ltr"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={
                  provider === "supabase"
                    ? "https://your-project-id.supabase.co"
                    : "https://api.groq.com/openai/v1"
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-gray-700 dark:text-gray-300 block">
                {isAr ? "النموذج الافتراضي / النطاق (اختياري)" : "Default Model / Scope (Optional)"}
              </label>
              <input
                type="text"
                dir="ltr"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="openai/gpt-oss-120b"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              {provider === "groq" && (
                <div className="flex flex-wrap gap-1.5 pt-1" dir="ltr">
                  {[
                    "openai/gpt-oss-120b",
                    "openai/gpt-oss-20b",
                    "qwen/qwen3.8-27b",
                    "allam-2-7b"
                  ].map((freeModelId) => (
                    <button
                      key={freeModelId}
                      type="button"
                      onClick={() => setModel(freeModelId)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-mono border cursor-pointer transition ${
                        model === freeModelId
                          ? "bg-orange-600 border-orange-600 text-white"
                          : "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:border-orange-400"
                      }`}
                    >
                      {freeModelId}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <label className="font-bold text-gray-700 dark:text-gray-300 block">
              {isAr ? "ملاحظات الاستخدام أو الحساب المرتبط" : "Usage Notes / Associated Account"}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={isAr ? "أي تفاصيل حول الصلاحيات أو البريد المسجل به..." : "Permissions, quotas, account email..."}
              className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          {provider === "groq" && (
            <label className="flex items-center gap-2.5 p-3 rounded-xl bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200/70 dark:border-orange-900/50 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500"
              />
              <span className="font-bold text-orange-900 dark:text-orange-200">
                {isAr
                  ? "تفعيل هذا المفتاح فوراً لتشغيل جميع ميزات الذكاء الاصطناعي عبر Groq في التطبيق"
                  : "Activate this key to power all Groq AI features across the workspace"}
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setIsFormOpen(false);
              }}
              className="px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-800 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 cursor-pointer"
            >
              {isAr ? "إلغاء" : "Cancel"}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {editingToken
                  ? isAr
                    ? "حفظ التعديلات"
                    : "Update Token"
                  : isAr
                  ? "حفظ في السجل"
                  : "Save Token"}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:max-w-sm">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isAr ? "ابحث بالاسم، المزوّد، النموذج..." : "Search by name, provider, model..."}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {["all", "groq", "openai", "anthropic", "huggingface", "github", "firebase", "supabase", "custom"].map((prov) => (
            <button
              key={prov}
              type="button"
              onClick={() => setProviderFilter(prov)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap cursor-pointer transition ${
                providerFilter === prov
                  ? "bg-indigo-600 border-indigo-600 text-white"
                  : "bg-gray-50 dark:bg-gray-950 border-gray-200 dark:border-gray-800 text-gray-600 dark:text-gray-300 hover:border-indigo-400"
              }`}
            >
              {prov === "all" ? (isAr ? "الكل" : "All") : PROVIDER_META[prov as ApiTokenProvider].label}
            </button>
          ))}
        </div>
      </div>

      {/* Tokens Grid */}
      {filteredTokens.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-gray-900 border border-dashed border-gray-200 dark:border-gray-800 rounded-3xl space-y-3">
          <KeyRound className="w-9 h-9 text-gray-400 mx-auto" />
          <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200">
            {tokens.length === 0
              ? isAr
                ? "لا توجد مفاتيح API أو توكينات مسجلة بعد"
                : "No API keys or tokens registered yet"
              : isAr
              ? "لا توجد نتائج مطابقة للبحث"
              : "No tokens match your filter"}
          </h3>
          <p className="text-xs text-gray-400 max-w-md mx-auto">
            {isAr
              ? "أضف مفتاح Groq أو أي توكنات تطوير خاصة بك هنا لإدارتها واختبارها وتفعيلها بأمان."
              : "Register your Groq API key or other developer tokens above to verify, copy, and activate them."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTokens.map((tok) => {
            const meta = PROVIDER_META[tok.provider] || PROVIDER_META.custom;
            const isRevealed = Boolean(revealedIds[tok.id]);
            const isCopied = copiedId === tok.id;
            const isVerifying = verifyingId === tok.id;

            return (
              <div
                key={tok.id}
                className={`p-5 rounded-3xl bg-white dark:bg-gray-900 border transition flex flex-col justify-between gap-4 shadow-sm ${
                  tok.provider === "groq" && tok.isActive
                    ? "border-orange-400/70 dark:border-orange-500/60 ring-2 ring-orange-500/10"
                    : "border-gray-200 dark:border-gray-800"
                }`}
              >
                <div className="space-y-3">
                  {/* Top Badges & Actions */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                          {tok.environment}
                        </span>
                        {tok.provider === "groq" && tok.isActive && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                            <Zap className="w-3 h-3" />
                            <span>{isAr ? "نشط في التطبيق" : "Active AI Key"}</span>
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-extrabold text-gray-900 dark:text-white truncate">{tok.name}</h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSaveToken({ ...tok, favorite: !tok.favorite })}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-amber-500 cursor-pointer"
                        title={isAr ? "تثبيت في المفضلة" : "Favorite"}
                      >
                        <Star className={`w-4 h-4 ${tok.favorite ? "fill-amber-400 text-amber-400" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditClick(tok)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 cursor-pointer"
                        title={isAr ? "تعديل" : "Edit"}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {confirmDeleteId === tok.id ? (
                        <div className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-lg px-1.5 py-0.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteToken(tok.id);
                              setConfirmDeleteId(null);
                            }}
                            className="p-0.5 text-rose-600 hover:text-rose-700 cursor-pointer"
                            title={isAr ? "تأكيد الحذف" : "Confirm"}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="p-0.5 text-gray-500 hover:text-gray-700 cursor-pointer"
                            title={isAr ? "إلغاء" : "Cancel"}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tok.id)}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-rose-500 cursor-pointer"
                          title={isAr ? "حذف" : "Delete"}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Secret Value Box */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-200/70 dark:border-gray-800 font-mono text-xs">
                    <span className="truncate text-gray-800 dark:text-gray-200 select-all" dir="ltr">
                      {isRevealed ? tok.tokenValue : maskSecret(tok.tokenValue)}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedIds((prev) => ({ ...prev, [tok.id]: !prev[tok.id] }))
                        }
                        className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-800 cursor-pointer"
                        title={isRevealed ? (isAr ? "إخفاء" : "Hide") : isAr ? "إظهار" : "Reveal"}
                      >
                        {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopySecret(tok)}
                        className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-200 dark:hover:bg-gray-800 cursor-pointer"
                        title={isAr ? "نسخ المفتاح" : "Copy"}
                      >
                        {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Metadata & Notes */}
                  {(tok.baseUrl || tok.model || tok.notes) && (
                    <div className="space-y-1 text-[11px] text-gray-500 dark:text-gray-400">
                      {tok.baseUrl && (
                        <div className="flex items-center gap-1.5 font-mono truncate" dir="ltr">
                          <Globe className="w-3 h-3 shrink-0 text-gray-400" />
                          <span className="truncate">{tok.baseUrl}</span>
                        </div>
                      )}
                      {tok.model && (
                        <div className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400" dir="ltr">
                          Model: {tok.model}
                        </div>
                      )}
                      {tok.notes && <p className="text-xs text-gray-600 dark:text-gray-300">{tok.notes}</p>}
                    </div>
                  )}

                  {/* Verification Result */}
                  {tok.verifiedStatus && tok.verifiedStatus !== "untested" && (
                    <div
                      className={`px-3 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-between gap-2 ${
                        tok.verifiedStatus === "valid"
                          ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300"
                          : "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      <span className="truncate">{tok.verifiedDetail || tok.verifiedStatus}</span>
                      {tok.lastVerifiedAt && (
                        <span className="font-mono text-[10px] opacity-75 shrink-0">
                          {new Date(tok.lastVerifiedAt).toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                  <button
                    type="button"
                    disabled={isVerifying}
                    onClick={() => handleVerifyLive(tok)}
                    className="flex-1 py-2 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isVerifying ? "animate-spin" : ""}`} />
                    <span>{isVerifying ? (isAr ? "جاري الفحص..." : "Testing...") : isAr ? "اختبار الصلاحية" : "Verify Live"}</span>
                  </button>

                  {tok.provider === "groq" && (
                    <button
                      type="button"
                      onClick={() => handleToggleGroqActive(tok)}
                      className={`py-2 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition ${
                        tok.isActive
                          ? "bg-emerald-600 text-white hover:bg-emerald-700"
                          : "bg-orange-500 hover:bg-orange-600 text-white"
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>
                        {tok.isActive
                          ? isAr
                            ? "مفعّل (إيقاف)"
                            : "Active (Disable)"
                          : isAr
                          ? "تفعيل لـ Groq"
                          : "Use for Groq AI"}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
