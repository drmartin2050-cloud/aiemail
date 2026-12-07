/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Bookmark, EmailContact } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import {
  N8nWebhookConfig,
  N8nTriggerEvent,
  N8nExecutionLog,
  N8nQueuedItem,
  loadN8nWebhooks,
  saveN8nWebhooks,
  loadN8nLogs,
  clearN8nLogs,
  triggerN8nWebhook,
  getSavedInboundSecret,
  setSavedInboundSecret,
  fetchN8nServerStatus,
  claimN8nInboundSecret,
  fetchN8nInboundQueue,
  ackN8nInboundQueue,
  buildSampleN8nWorkflowJson
} from "../services/n8n";
import {
  Workflow,
  Plus,
  Send,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  Download,
  KeyRound,
  Inbox,
  History,
  ArrowRightLeft,
  Power,
  Globe
} from "lucide-react";

interface N8nWorkflowsPageProps {
  bookmarks: Bookmark[];
  emails: EmailContact[];
  onSaveBookmark: (b: any) => Promise<any>;
  onSaveEmail: (e: any) => Promise<any>;
  onRefresh: () => Promise<void>;
}

const EVENT_LABELS: Record<N8nTriggerEvent, { ar: string; en: string }> = {
  manual: { ar: "تشغيل يدوي فقط", en: "Manual trigger only" },
  "bookmark.created": { ar: "تلقائي عند حفظ رابط جديد", en: "Auto on new bookmark" },
  "email.created": { ar: "تلقائي عند حفظ إيميل جديد", en: "Auto on new email" },
  "links.audited": { ar: "عند فحص الروابط", en: "On broken-link audit" },
  "workspace.snapshot": { ar: "إرسال نسخة كاملة للورك فلو", en: "Workspace full snapshot" }
};

export function N8nWorkflowsPage({
  bookmarks,
  emails,
  onSaveBookmark,
  onSaveEmail,
  onRefresh
}: N8nWorkflowsPageProps) {
  const { language } = useLanguage();
  const isAr = language === "ar";

  const [activeTab, setActiveTab] = useState<"outbound" | "inbound" | "logs">("outbound");

  // Outbound hooks
  const [webhooks, setWebhooks] = useState<N8nWebhookConfig[]>(() => loadN8nWebhooks());
  const [logs, setLogs] = useState<N8nExecutionLog[]>(() => loadN8nLogs());
  const [hookName, setHookName] = useState("");
  const [hookUrl, setHookUrl] = useState("");
  const [hookMethod, setHookMethod] = useState<"POST" | "GET">("POST");
  const [hookEvent, setHookEvent] = useState<N8nTriggerEvent>("bookmark.created");
  const [hookHeaderName, setHookHeaderName] = useState("");
  const [hookHeaderValue, setHookHeaderValue] = useState("");
  const [directFallback, setDirectFallback] = useState(false);

  const [runningHookId, setRunningHookId] = useState<string | null>(null);
  const [lastTestOutput, setLastTestOutput] = useState<{
    hookName: string;
    ok: boolean;
    status: number | null;
    latencyMs: number;
    body: string;
  } | null>(null);

  // Inbound bridge & queue
  const [serverStatus, setServerStatus] = useState<{
    available: boolean;
    hasEnvSecret: boolean;
    configured: boolean;
    queueCount: number;
  } | null>(null);
  const [inboundSecret, setInboundSecret] = useState<string>(() => getSavedInboundSecret());
  const [claimingSecret, setClaimingSecret] = useState(false);
  const [inboundMsg, setInboundMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [queueItems, setQueueItems] = useState<N8nQueuedItem[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [importingQueue, setImportingQueue] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const appOrigin = typeof window !== "undefined" ? window.location.origin : "https://your-app-domain.com";
  const inboundEndpoint = `${appOrigin}/api/n8n/inbound`;

  const refreshStatus = async () => {
    const st = await fetchN8nServerStatus();
    setServerStatus(st);
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  const copyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleAddWebhook = (e: React.FormEvent) => {
    e.preventDefault();
    const urlTrimmed = hookUrl.trim();
    if (!urlTrimmed) return;
    try {
      const u = new URL(urlTrimmed);
      if (u.protocol !== "http:" && u.protocol !== "https:") return;
    } catch {
      return;
    }

    const newHook: N8nWebhookConfig = {
      id: `n8n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: hookName.trim() || "n8n Workflow Webhook",
      webhookUrl: urlTrimmed,
      method: hookMethod,
      event: hookEvent,
      headerName: hookHeaderName.trim() || undefined,
      headerValue: hookHeaderValue.trim() || undefined,
      enabled: true,
      directBrowserFallback: directFallback
    };

    const next = [newHook, ...webhooks];
    setWebhooks(next);
    saveN8nWebhooks(next);
    setHookName("");
    setHookUrl("");
    setHookHeaderName("");
    setHookHeaderValue("");
  };

  const handleToggleWebhook = (id: string) => {
    const next = webhooks.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w));
    setWebhooks(next);
    saveN8nWebhooks(next);
  };

  const handleDeleteWebhook = (id: string) => {
    const next = webhooks.filter((w) => w.id !== id);
    setWebhooks(next);
    saveN8nWebhooks(next);
  };

  const handleTriggerWebhookNow = async (hook: N8nWebhookConfig, sendFullSnapshot: boolean = false) => {
    setRunningHookId(hook.id);
    try {
      const payload = sendFullSnapshot
        ? {
            bookmarksCount: bookmarks.length,
            emailsCount: emails.length,
            bookmarks: bookmarks.slice(0, 100),
            emails: emails.slice(0, 100)
          }
        : {
            test: true,
            workspaceStats: {
              bookmarksCount: bookmarks.length,
              emailsCount: emails.length
            },
            sampleBookmark: bookmarks[0] || {
              title: "Smart Workspace Test Link",
              url: "https://n8n.io",
              category: "TECH"
            }
          };

      const res = await triggerN8nWebhook(
        hook,
        sendFullSnapshot ? "workspace.snapshot" : hook.event,
        payload
      );

      setWebhooks(loadN8nWebhooks());
      setLogs(loadN8nLogs());
      setLastTestOutput({
        hookName: hook.name,
        ok: res.ok,
        status: res.status,
        latencyMs: res.latencyMs,
        body:
          res.error ||
          (typeof res.responseBody === "string"
            ? res.responseBody
            : JSON.stringify(res.responseBody, null, 2))
      });
    } finally {
      setRunningHookId(null);
    }
  };

  const handleGenerateRandomSecret = () => {
    const bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    const token =
      "n8n_sec_" +
      Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    setInboundSecret(token);
  };

  const isPreviewHost =
    typeof window !== "undefined" && window.location.hostname.startsWith("ais-dev-");

  const handleActivateInboundSecret = async () => {
    const clean = inboundSecret.trim();
    if (!clean) {
      setInboundMsg({
        ok: false,
        text: isAr ? "أدخل رمز الحماية (x-n8n-secret) أولاً." : "Enter your x-n8n-secret first."
      });
      return;
    }

    if (!serverStatus?.hasEnvSecret && clean.length < 8) {
      setInboundMsg({
        ok: false,
        text: isAr ? "يجب أن يكون المفتاح السري 8 أحرف على الأقل." : "Secret must be at least 8 characters."
      });
      return;
    }

    setClaimingSecret(true);
    setInboundMsg(null);
    try {
      if (serverStatus?.hasEnvSecret) {
        setSavedInboundSecret(clean);
        const pingRes = await fetch("/api/n8n/inbound", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-n8n-secret": clean },
          body: JSON.stringify({ action: "ping" })
        });
        const pingData = await pingRes.json().catch(() => ({}));
        if (pingRes.ok) {
          setInboundMsg({
            ok: true,
            text: isAr
              ? "✅ الرمز متطابق تماماً مع N8N_WEBHOOK_SECRET على السيرفر وتم حفظه محلياً لفحص الوارد."
              : "✅ Secret matches server N8N_WEBHOOK_SECRET and saved for queue access."
          });
          await refreshStatus();
        } else {
          setInboundMsg({
            ok: false,
            text:
              pingData?.error ||
              (isAr
                ? "❌ الرمز لا يطابق قيمة N8N_WEBHOOK_SECRET المضبوطة في أسرار السيرفر."
                : "❌ Secret does not match server N8N_WEBHOOK_SECRET.")
          });
        }
        return;
      }

      const prevSaved = getSavedInboundSecret();
      const res = await claimN8nInboundSecret(clean, prevSaved && prevSaved !== clean ? prevSaved : undefined);
      setSavedInboundSecret(clean);
      if (res.ok) {
        setInboundMsg({
          ok: true,
          text: isAr
            ? "✅ تم تفعيل وحفظ رمز الحماية على السيرفر — يمكنك استخدامه الآن في عقدة HTTP Request داخل n8n."
            : "✅ Inbound secret active on server — ready for n8n HTTP Request nodes."
        });
        await refreshStatus();
      } else {
        setInboundMsg({
          ok: false,
          text: res.error || (isAr ? "تعذر تسجيل المفتاح على السيرفر." : "Failed to register secret.")
        });
      }
    } catch (err: any) {
      setSavedInboundSecret(clean);
      setInboundMsg({
        ok: false,
        text: err?.message || (isAr ? "تعذر الاتصال بالسيرفر." : "Server unavailable.")
      });
    } finally {
      setClaimingSecret(false);
    }
  };

  const handleFetchQueue = async () => {
    const secret = inboundSecret.trim() || getSavedInboundSecret();
    if (!secret) {
      setInboundMsg({
        ok: false,
        text: isAr ? "أدخل رمز الحماية (x-n8n-secret) أولاً." : "Enter your x-n8n-secret first."
      });
      return;
    }
    setLoadingQueue(true);
    setInboundMsg(null);
    try {
      const items = await fetchN8nInboundQueue(secret);
      setQueueItems(items);
      await refreshStatus();
      if (items.length === 0) {
        setInboundMsg({
          ok: true,
          text: isAr ? "لا توجد عناصر معلّقة في صندوق وارد n8n حالياً." : "n8n inbound queue is currently empty."
        });
      }
    } catch (err: any) {
      setInboundMsg({
        ok: false,
        text: err?.message || (isAr ? "فشل سحب قائمة الانتظار من n8n." : "Failed to fetch n8n queue.")
      });
    } finally {
      setLoadingQueue(false);
    }
  };

  const handleImportQueueToWorkspace = async () => {
    if (queueItems.length === 0) return;
    const secret = inboundSecret.trim() || getSavedInboundSecret();
    setImportingQueue(true);
    try {
      const ackIds: string[] = [];
      for (const item of queueItems) {
        if (item.type === "bookmark") {
          await onSaveBookmark(item.data);
          ackIds.push(item.id);
        } else if (item.type === "email") {
          await onSaveEmail(item.data);
          ackIds.push(item.id);
        }
      }
      if (secret && ackIds.length > 0) {
        await ackN8nInboundQueue(secret, ackIds);
      }
      await onRefresh();
      setQueueItems([]);
      await refreshStatus();
      setInboundMsg({
        ok: true,
        text: isAr
          ? `✅ تم استيراد ${ackIds.length} عنصر من n8n إلى مساحة عملك بنجاح.`
          : `✅ Imported ${ackIds.length} items from n8n into your workspace.`
      });
    } catch (err: any) {
      setInboundMsg({
        ok: false,
        text: err?.message || (isAr ? "تعذر استيراد بعض العناصر." : "Import failed.")
      });
    } finally {
      setImportingQueue(false);
    }
  };

  const handleDownloadWorkflowJson = () => {
    const json = buildSampleN8nWorkflowJson(appOrigin, inboundSecret.trim() || "YOUR_N8N_SECRET");
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "smart-workspace-n8n-workflow.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const samplePushBookmarkBody = JSON.stringify(
    {
      action: "push-bookmark",
      workflowName: "My n8n Workflow",
      data: {
        url: "https://github.com/n8n-io/n8n",
        title: "n8n Automation Platform",
        description: "Added automatically from n8n workflow",
        category: "TECH",
        tags: ["n8n", "automation"]
      }
    },
    null,
    2
  );

  return (
    <div className="space-y-6 pb-10" id="n8n_workflows_page">
      {/* Page Hero Banner */}
      <div className="bg-gradient-to-br from-rose-600 via-orange-600 to-amber-600 text-white rounded-3xl p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <div className="h-10 w-10 rounded-2xl bg-white/15 backdrop-blur flex items-center justify-center">
                <Workflow className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-black font-sans">
                  {isAr ? "مركز الربط والأتمتة مع n8n Workflows" : "n8n Workflows Automation Hub"}
                </h1>
                <p className="text-xs text-white/90 font-medium">
                  {isAr
                    ? "ربط ثنائي الاتجاه: أرسل أحداث مساحتك إلى n8n Webhook، أو استقبل روابط وإيميلات وتحليلات مباشرة من n8n HTTP Request."
                    : "Bidirectional automation: push workspace events to n8n Webhooks or receive bookmarks/emails & actions from n8n HTTP Request nodes."}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadWorkflowJson}
              className="px-3.5 py-2 rounded-xl bg-white text-rose-700 hover:bg-rose-50 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow transition"
            >
              <Download className="h-4 w-4" />
              <span>{isAr ? "تحميل قالب Workflow جاهز لـ n8n (.json)" : "Download n8n Workflow (.json)"}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mt-5">
          <button
            type="button"
            onClick={() => setActiveTab("outbound")}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === "outbound" ? "bg-white text-rose-700 shadow" : "bg-white/15 hover:bg-white/25 text-white"
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isAr ? `إرسال إلى n8n (${webhooks.length})` : `Outbound Webhooks (${webhooks.length})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("inbound")}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === "inbound" ? "bg-white text-rose-700 shadow" : "bg-white/15 hover:bg-white/25 text-white"
            }`}
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
            <span>
              {isAr
                ? `استقبال من n8n (${serverStatus?.queueCount ?? queueItems.length})`
                : `Inbound from n8n (${serverStatus?.queueCount ?? queueItems.length})`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLogs(loadN8nLogs());
              setActiveTab("logs");
            }}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              activeTab === "logs" ? "bg-white text-rose-700 shadow" : "bg-white/15 hover:bg-white/25 text-white"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>{isAr ? `سجل التنفيذ (${logs.length})` : `Execution Logs (${logs.length})`}</span>
          </button>
        </div>
      </div>

      {/* TAB 1: OUTBOUND WEBHOOKS (APP -> N8N) */}
      {activeTab === "outbound" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddWebhook}
            className="lg:col-span-5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 space-y-4 shadow-sm h-fit"
          >
            <h2 className="text-sm font-black text-gray-900 dark:text-white flex items-center gap-2">
              <Plus className="h-4 w-4 text-rose-600" />
              <span>{isAr ? "ربط n8n Webhook جديد" : "Connect New n8n Webhook"}</span>
            </h2>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300">
                {isAr ? "اسم الـ Workflow" : "Workflow Name"}
              </label>
              <input
                type="text"
                value={hookName}
                onChange={(e) => setHookName(e.target.value)}
                placeholder={isAr ? "مثال: إرسال الروابط الجديدة إلى تيليجرام / Notion" : "e.g. Sync bookmarks to Notion"}
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs text-gray-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300">
                {isAr ? "رابط Webhook من n8n (Test أو Production URL)" : "n8n Webhook URL"}
              </label>
              <input
                type="url"
                required
                dir="ltr"
                value={hookUrl}
                onChange={(e) => setHookUrl(e.target.value)}
                placeholder="https://your-n8n.app.n8n.cloud/webhook/..."
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs font-mono text-gray-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300">
                  {isAr ? "الحدث المُشغّل" : "Trigger Event"}
                </label>
                <select
                  value={hookEvent}
                  onChange={(e) => setHookEvent(e.target.value as N8nTriggerEvent)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs font-semibold text-gray-900 dark:text-white"
                >
                  {Object.entries(EVENT_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {isAr ? lbl.ar : lbl.en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-600 dark:text-gray-300">Method</label>
                <select
                  value={hookMethod}
                  onChange={(e) => setHookMethod(e.target.value as "POST" | "GET")}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs font-mono text-gray-900 dark:text-white"
                >
                  <option value="POST">POST (JSON)</option>
                  <option value="GET">GET</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-500">
                  {isAr ? "Header اختياري (اسم)" : "Optional Header Name"}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={hookHeaderName}
                  onChange={(e) => setHookHeaderName(e.target.value)}
                  placeholder="Authorization"
                  className="w-full px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-gray-500">
                  {isAr ? "قيمة الـ Header" : "Header Value"}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  value={hookHeaderValue}
                  onChange={(e) => setHookHeaderValue(e.target.value)}
                  placeholder="Bearer ..."
                  className="w-full px-3 py-1.5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs font-mono"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={directFallback}
                onChange={(e) => setDirectFallback(e.target.checked)}
                className="rounded border-gray-300 text-rose-600"
              />
              <span>
                {isAr
                  ? "إرسال مباشر من المتصفح إذا كان n8n يعمل على localhost"
                  : "Send directly from browser for localhost n8n"}
              </span>
            </label>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow"
            >
              <Plus className="h-4 w-4" />
              <span>{isAr ? "حفظ وتفعيل الربط مع n8n" : "Save & Enable Webhook"}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            {webhooks.length === 0 ? (
              <div className="bg-white dark:bg-gray-900 border border-dashed border-gray-300 dark:border-gray-700 rounded-2xl p-8 text-center space-y-2">
                <Workflow className="h-10 w-10 text-rose-400 mx-auto" />
                <h3 className="text-sm font-bold text-gray-800 dark:text-gray-200">
                  {isAr ? "لم تضف أي Webhook من n8n بعد" : "No n8n Webhooks Connected Yet"}
                </h3>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  {isAr
                    ? "افتح n8n وأنشئ عقدة Webhook ثم انسخ رابط الـ Production/Test Webhook وأضفه هنا لتشغيل الـ Workflow تلقائياً أو بضغطة زر."
                    : "Create a Webhook node in n8n, paste its URL on the left, and trigger your workflows automatically or manually."}
                </p>
              </div>
            ) : (
              webhooks.map((hook) => (
                <div
                  key={hook.id}
                  className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 space-y-3 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-black text-gray-900 dark:text-white">{hook.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300">
                          {isAr ? EVENT_LABELS[hook.event]?.ar : EVENT_LABELS[hook.event]?.en}
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
                          {hook.method}
                        </span>
                      </div>
                      <p dir="ltr" className="text-[11px] font-mono text-gray-500 truncate max-w-lg">
                        {hook.webhookUrl}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleWebhook(hook.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                          hook.enabled
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                            : "bg-gray-100 text-gray-500 dark:bg-gray-800"
                        }`}
                      >
                        <Power className="h-3 w-3" />
                        <span>{hook.enabled ? (isAr ? "مفعل" : "Active") : isAr ? "متوقف" : "Paused"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteWebhook(hook.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 dark:border-gray-800">
                    <div className="text-[11px] text-gray-500">
                      {hook.lastTriggeredAt ? (
                        <span className={hook.lastOk ? "text-emerald-600 font-semibold" : "text-rose-600 font-semibold"}>
                          {hook.lastOk ? "✅" : "⚠️"} HTTP {hook.lastStatus ?? "ERR"} ({hook.lastLatencyMs ?? 0}ms)
                        </span>
                      ) : (
                        <span>{isAr ? "لم يتم اختباره بعد" : "Not tested yet"}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={runningHookId === hook.id}
                        onClick={() => handleTriggerWebhookNow(hook, true)}
                        className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isAr ? "إرسال نسخة البيانات الحالية" : "Send Full Snapshot"}
                      </button>
                      <button
                        type="button"
                        disabled={runningHookId === hook.id}
                        onClick={() => handleTriggerWebhookNow(hook, false)}
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Send className="h-3 w-3" />
                        <span>
                          {runningHookId === hook.id
                            ? isAr
                              ? "جاري الإرسال..."
                              : "Sending..."
                            : isAr
                            ? "اختبار وتشغيل الآن"
                            : "Test Trigger Now"}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}

            {lastTestOutput && (
              <div
                className={`rounded-2xl p-4 border text-xs space-y-2 ${
                  lastTestOutput.ok
                    ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800"
                    : "bg-rose-50/70 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800"
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1.5">
                    {lastTestOutput.ok ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-rose-600" />
                    )}
                    {lastTestOutput.hookName} — HTTP {lastTestOutput.status ?? "ERR"} ({lastTestOutput.latencyMs}ms)
                  </span>
                </div>
                <pre dir="ltr" className="bg-white/80 dark:bg-gray-900 p-3 rounded-xl text-[11px] font-mono overflow-x-auto max-h-48">
                  {lastTestOutput.body}
                </pre>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: INBOUND BRIDGE (N8N -> APP) */}
      {activeTab === "inbound" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 space-y-4 shadow-sm">
            <h2 className="text-sm font-black text-gray-900 dark:text-white flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-rose-600" />
              <span>{isAr ? "إعداد استقبال الأوامر من عقدة HTTP Request في n8n" : "Configure n8n Inbound Endpoint"}</span>
            </h2>

            {isPreviewHost && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
                <p className="font-extrabold">
                  {isAr
                    ? "تنبيه مهم حول رابط المعاينة (ais-dev-...):"
                    : "Important Preview URL Notice (ais-dev-...):"}
                </p>
                <p>
                  {isAr
                    ? "إرسال البيانات من البرنامج إلى n8n يعمل فوراً الآن. أما اتصال n8n الخارجي بهذا الرابط (/api/n8n/inbound) فسيواجه صفحة دخول Google أثناء المعاينة؛ انشر التطبيق (Publish أو على Render/Railway) واستخدم الرابط المنشور، أو اربط n8n مباشرة بقاعدة بيانات Supabase المشتركة."
                    : "Outbound webhooks to n8n work immediately. Inbound requests from external n8n to this preview URL hit Google auth proxy until you Publish/deploy the app (or connect n8n directly to Supabase)."}
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-gray-500">
                {isAr ? "رابط الاستقبال (ضعه في URL داخل HTTP Request في n8n):" : "Inbound Endpoint URL:"}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  value={inboundEndpoint}
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => copyText(inboundEndpoint, "inbound-url")}
                  className="px-3 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === "inbound-url" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{isAr ? "نسخ" : "Copy"}</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-gray-500">
                  {isAr ? "رمز الحماية (Header: x-n8n-secret):" : "Inbound Secret Header (x-n8n-secret):"}
                </label>
                {!serverStatus?.hasEnvSecret && (
                  <button
                    type="button"
                    onClick={handleGenerateRandomSecret}
                    className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    {isAr ? "توليد رمز قوي عشوائي" : "Generate Random Secret"}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  dir="ltr"
                  value={inboundSecret}
                  onChange={(e) => setInboundSecret(e.target.value)}
                  placeholder="n8n_sec_..."
                  className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => copyText(inboundSecret, "inbound-secret")}
                  disabled={!inboundSecret.trim()}
                  className="px-2.5 py-2 rounded-xl bg-gray-100 dark:bg-gray-800 text-xs font-bold cursor-pointer disabled:opacity-40"
                >
                  {copiedId === "inbound-secret" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  disabled={claimingSecret}
                  onClick={handleActivateInboundSecret}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {claimingSecret
                    ? "..."
                    : serverStatus?.hasEnvSecret
                    ? isAr
                      ? "اختبار وحفظ"
                      : "Verify & Save"
                    : isAr
                    ? "حفظ وتفعيل"
                    : "Activate"}
                </button>
              </div>
              {serverStatus && (
                <p className="text-[11px] text-gray-500">
                  {serverStatus.available
                    ? serverStatus.hasEnvSecret
                      ? isAr
                        ? "✅ رمز N8N_WEBHOOK_SECRET مضبوط في أسرار السيرفر (Environment Secrets) — أدخل نفس القيمة هنا للتحقق وفحص الوارد."
                        : "✅ Server N8N_WEBHOOK_SECRET is configured in Secrets — enter matching secret here to verify & read queue."
                      : serverStatus.configured
                      ? isAr
                        ? "✅ جسر السيرفر مفعّل ومؤمّن برمز الحماية."
                        : "✅ Server bridge active and secret-protected."
                      : isAr
                      ? "⚠️ أدخل رمز حماية واضغط حفظ وتفعيل ليبدأ السيرفر باستقبال طلبات n8n."
                      : "⚠️ Set and activate an inbound secret above to authorize n8n requests."
                    : isAr
                    ? "ℹ️ الاستضافة الثابتة الحالية لا تدعم استقبال Webhooks مباشرة؛ انشر التطبيق على Render أو Docker أو Railway لاستقبال طلبات n8n."
                    : "ℹ️ Static host detected; deploy Node server (Render/Docker/Railway) to receive inbound n8n HTTP requests."}
                </p>
              )}
            </div>

            {inboundMsg && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold ${
                  inboundMsg.ok
                    ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300"
                }`}
              >
                {inboundMsg.text}
              </div>
            )}

            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-gray-600 dark:text-gray-300">
                  {isAr ? "مثال Body (JSON) لعقدة HTTP Request لإضافة رابط من n8n:" : "Sample JSON Body for n8n HTTP Request:"}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(samplePushBookmarkBody, "sample-json")}
                  className="text-[11px] font-bold text-rose-600 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === "sample-json" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  <span>{isAr ? "نسخ JSON" : "Copy JSON"}</span>
                </button>
              </div>
              <pre dir="ltr" className="bg-gray-950 text-emerald-300 p-3 rounded-xl text-[11px] font-mono overflow-x-auto">
                {samplePushBookmarkBody}
              </pre>
              <p className="text-[11px] text-gray-500">
                {isAr
                  ? "الإجراءات المدعومة في action: ping، push-bookmark، push-email، analyze-url، verify-email، supabase-pull، supabase-push."
                  : "Supported actions: ping, push-bookmark, push-email, analyze-url, verify-email, supabase-pull, supabase-push."}
              </p>
            </div>
          </div>

          {/* Inbound Queue Panel */}
          <div className="lg:col-span-6 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 space-y-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-gray-900 dark:text-white flex items-center gap-2">
                <Inbox className="h-4 w-4 text-rose-600" />
                <span>{isAr ? "صندوق الوارد من n8n" : "n8n Inbound Queue"}</span>
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingQueue}
                  onClick={handleFetchQueue}
                  className="px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingQueue ? "animate-spin" : ""}`} />
                  <span>{isAr ? "فحص وتحديث الوارد" : "Check Queue"}</span>
                </button>
                {queueItems.length > 0 && (
                  <button
                    type="button"
                    disabled={importingQueue}
                    onClick={handleImportQueueToWorkspace}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    {importingQueue
                      ? isAr
                        ? "جاري الاستيراد..."
                        : "Importing..."
                      : isAr
                      ? `استيراد الكل (${queueItems.length})`
                      : `Import All (${queueItems.length})`}
                  </button>
                )}
              </div>
            </div>

            {queueItems.length === 0 ? (
              <div className="border border-dashed border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center space-y-2 text-xs text-gray-500">
                <Globe className="h-8 w-8 text-gray-400 mx-auto" />
                <p>
                  {isAr
                    ? "اضغط «فحص وتحديث الوارد» لعرض أي روابط أو إيميلات أرسلها الـ Workflow الخاص بك على n8n واستيرادها بضغطة واحدة."
                    : "Click Check Queue to view and import bookmarks or emails pushed by your n8n workflows."}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto">
                {queueItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-850 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-700">
                        {item.type}
                      </span>
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate mt-1">
                        {item.type === "bookmark" ? item.data.title : item.data.email}
                      </p>
                      <p dir="ltr" className="text-[11px] font-mono text-gray-500 truncate">
                        {item.type === "bookmark" ? item.data.url : item.data.company || item.data.domain}
                      </p>
                    </div>
                    <span className="text-[10px] text-gray-400 shrink-0">
                      {new Date(item.receivedAt).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: EXECUTION LOGS */}
      {activeTab === "logs" && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 space-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-gray-900 dark:text-white">
              {isAr ? "سجل استدعاءات n8n Webhook" : "n8n Webhook Execution History"}
            </h2>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearN8nLogs();
                  setLogs([]);
                }}
                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
              >
                {isAr ? "مسح السجل" : "Clear Logs"}
              </button>
            )}
          </div>

          {logs.length === 0 ? (
            <p className="text-xs text-gray-500 py-8 text-center">
              {isAr ? "لا توجد عمليات تشغيل مسجلة حتى الآن." : "No webhook runs recorded yet."}
            </p>
          ) : (
            <div className="space-y-2">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl border border-gray-150 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-850 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className={log.ok ? "text-emerald-600 font-bold" : "text-rose-600 font-bold"}>
                        {log.ok ? "✅" : "❌"} {log.webhookName}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-gray-200/70 dark:bg-gray-800 font-mono">
                        {log.event}
                      </span>
                    </div>
                    <p dir="ltr" className="text-[11px] font-mono text-gray-500 truncate max-w-2xl">
                      {log.responseSnippet}
                    </p>
                  </div>
                  <div className="text-[11px] font-mono text-gray-400">
                    HTTP {log.status ?? "ERR"} · {log.latencyMs}ms · {new Date(log.executedAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
