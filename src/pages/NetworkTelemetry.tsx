/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import {
  Activity,
  Server,
  HardDrive,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Wifi,
  Clock,
  Globe,
  ShieldCheck
} from "lucide-react";
import {
  TelemetryLogEntry,
  TelemetryPingResponse,
  StorageBreakdown,
  subscribeTelemetry,
  fetchTelemetryPing,
  measureRealStorage,
  clearNonEssentialCache
} from "../services/telemetry";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function NetworkTelemetry() {
  const { language } = useLanguage();
  const isAr = language === "ar";

  const [pingData, setPingData] = useState<TelemetryPingResponse | null>(null);
  const [pingError, setPingError] = useState<string | null>(null);
  const [isPinging, setIsPinging] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);

  const [logs, setLogs] = useState<TelemetryLogEntry[]>([]);
  const [storage, setStorage] = useState<StorageBreakdown | null>(null);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);

  const refreshStorage = useCallback(async () => {
    const measured = await measureRealStorage();
    setStorage(measured);
  }, []);

  const runLivePing = useCallback(async () => {
    setIsPinging(true);
    setPingError(null);
    try {
      const data = await fetchTelemetryPing();
      setPingData(data);
    } catch (err: any) {
      setPingError(err?.message || "Ping probe failed");
    } finally {
      setIsPinging(false);
      await refreshStorage();
    }
  }, [refreshStorage]);

  useEffect(() => {
    const unsub = subscribeTelemetry(setLogs);
    runLivePing();
    return unsub;
  }, [runLivePing]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      runLivePing();
    }, 10000);
    return () => clearInterval(timer);
  }, [autoRefresh, runLivePing]);

  const handleClearCache = async () => {
    const removed = clearNonEssentialCache();
    await refreshStorage();
    setCacheMessage(
      isAr
        ? `تم مسح ${removed} عنصر من سجل المحادثات والقياسات المؤقتة مع الحفاظ على بياناتك الأساسية.`
        : `Cleared ${removed} temporary cache/log keys while preserving core bookmarks, emails, and temp mail vault.`
    );
    setTimeout(() => setCacheMessage(null), 4000);
  };

  const reachableCount = pingData?.targets.filter((t) => t.reachable).length ?? 0;
  const totalTargets = pingData?.targets.length ?? 0;
  const avgLatency =
    pingData && pingData.targets.length > 0
      ? Math.round(
          pingData.targets.reduce((acc, item) => acc + item.latencyMs, 0) / pingData.targets.length
        )
      : null;

  return (
    <div className="space-y-6 pb-10">
      {/* Header Bar */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900 dark:text-white">
              {isAr ? "مراقبة الشبكة والتخزين الحقيقي" : "Live Network & Storage Inspector"}
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {isAr
                ? "قياسات حقيقية مباشرة لزمن استجابة الخوادم وحالة API ومساحة التخزين الفعلية بالمتصفح"
                : "Real HTTP probes, live request telemetry, and exact byte-level browser storage measurements"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              autoRefresh
                ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                : "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300"
            }`}
          >
            {autoRefresh
              ? isAr
                ? "تحديث تلقائي كل 10ث"
                : "Auto-Ping: 10s ON"
              : isAr
              ? "التحديث التلقائي متوقف"
              : "Auto-Ping: OFF"}
          </button>

          <button
            type="button"
            disabled={isPinging}
            onClick={runLivePing}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isPinging ? "animate-spin" : ""}`} />
            {isAr ? "فحص مباشر الآن" : "Run Live Probe"}
          </button>
        </div>
      </div>

      {/* Top Real KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>{isAr ? "حالة الخادم وذكاء Groq" : "Server & Groq API Key"}</span>
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-lg font-bold text-gray-900 dark:text-white">
            {pingData?.groqConfigured
              ? isAr
                ? "متصل ومهيأ (Groq)"
                : "Configured & Active (Groq)"
              : pingData
              ? isAr
                ? "مفتاح Groq مفقود"
                : "Missing Groq Key"
              : "..."}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">
            {pingData
              ? `${isAr ? "آخر فحص" : "Checked"}: ${new Date(pingData.checkedAt).toLocaleTimeString()}`
              : isAr
              ? "جاري الفحص..."
              : "Checking..."}
          </p>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>{isAr ? "الخدمات المتاحة" : "Reachable Services"}</span>
            <Wifi className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-lg font-bold text-gray-900 dark:text-white font-mono">
            {pingData ? `${reachableCount} / ${totalTargets}` : "--"}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">
            {isAr ? "فحص HTTP حقيقي من الخادم" : "Live server-side HTTP probes"}
          </p>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>{isAr ? "متوسط زمن الاستجابة" : "Average Latency"}</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-lg font-bold text-gray-900 dark:text-white font-mono">
            {avgLatency !== null ? `${avgLatency} ms` : "--"}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">
            {isAr ? "الوقت الفعلي بالميلي ثانية" : "Measured round-trip time"}
          </p>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
            <span>{isAr ? "مساحة LocalStorage الفعلية" : "Exact LocalStorage Usage"}</span>
            <HardDrive className="w-4 h-4 text-violet-500" />
          </div>
          <p className="text-lg font-bold text-gray-900 dark:text-white font-mono">
            {storage ? formatBytes(storage.totalBytes) : "--"}
          </p>
          <p className="text-[11px] text-gray-400 mt-1">
            {storage
              ? isAr
                ? `${storage.keys.length} مفتاح مخزن`
                : `${storage.keys.length} stored keys`
              : "..."}
          </p>
        </div>
      </div>

      {pingError && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{pingError}</span>
        </div>
      )}

      {/* Real Endpoints Health Table & Exact Browser Storage Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Upstream Probe Matrix */}
        <div className="lg:col-span-7 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-indigo-500" />
            {isAr ? "فحص الاتصال الحي بالخدمات الخارجية" : "Live Upstream Service Probes"}
          </h2>

          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {(pingData?.targets || []).map((target) => (
              <div key={target.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {target.reachable ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                    )}
                    <span className="text-xs font-bold text-gray-900 dark:text-white">{target.name}</span>
                  </div>
                  <p className="text-[11px] text-gray-400 truncate mt-0.5 font-mono" dir="ltr">
                    {target.url}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
                  <span
                    className={`px-2 py-0.5 rounded-md font-semibold ${
                      target.reachable
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {target.status !== null ? `HTTP ${target.status}` : target.error || "ERR"}
                  </span>
                  <span className="text-gray-600 dark:text-gray-300 w-16 text-end">
                    {target.latencyMs} ms
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Exact LocalStorage Breakdown */}
        <div className="lg:col-span-5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Server className="w-4 h-4 text-violet-500" />
              {isAr ? "تفاصيل التخزين الفعلي" : "Exact Storage Breakdown"}
            </h2>
            <button
              type="button"
              onClick={handleClearCache}
              className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 text-xs font-semibold flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isAr ? "مسح الكاش المؤقت" : "Clear Cache"}
            </button>
          </div>

          {cacheMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300">
              {cacheMessage}
            </div>
          )}

          {storage && (
            <div className="space-y-2.5 text-xs">
              {[
                {
                  labelAr: "الروابط وجهات الاتصال والبرومبتات",
                  labelEn: "Bookmarks, Contacts & Prompts",
                  bytes: storage.databaseBytes,
                  color: "bg-indigo-500"
                },
                {
                  labelAr: "خزنة البريد المؤقت الحقيقي",
                  labelEn: "Temp Mail Vault",
                  bytes: storage.tempMailBytes,
                  color: "bg-emerald-500"
                },
                {
                  labelAr: "سجل المحادثات وقياسات الشبكة",
                  labelEn: "Chat & Telemetry Logs",
                  bytes: storage.chatAndTelemetryBytes,
                  color: "bg-amber-500"
                },
                {
                  labelAr: "سلة المحذوفات",
                  labelEn: "Recycle Bin",
                  bytes: storage.trashBytes,
                  color: "bg-rose-500"
                },
                {
                  labelAr: "إعدادات أخرى",
                  labelEn: "Preferences & Other",
                  bytes: storage.otherBytes,
                  color: "bg-gray-500"
                }
              ].map((row, idx) => {
                const pct =
                  storage.totalBytes > 0 ? Math.round((row.bytes / storage.totalBytes) * 100) : 0;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-700 dark:text-gray-300 font-medium">
                        {isAr ? row.labelAr : row.labelEn}
                      </span>
                      <span className="font-mono text-gray-500">
                        {formatBytes(row.bytes)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                      <div className={`h-full ${row.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}

              {storage.browserQuotaBytes !== null && storage.browserUsageBytes !== null && (
                <p className="pt-2 border-t border-gray-100 dark:border-gray-800 text-[11px] text-gray-400">
                  {isAr
                    ? `استخدام أصل المتصفح الكلي: ${formatBytes(storage.browserUsageBytes)} من ${formatBytes(storage.browserQuotaBytes)}`
                    : `Origin Quota: ${formatBytes(storage.browserUsageBytes)} / ${formatBytes(storage.browserQuotaBytes)}`}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Real Client HTTP Request Telemetry Feed */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white">
            {isAr
              ? `سجل الطلبات الحقيقية المنفذة من المتصفح (${logs.length})`
              : `Real Client Request Log (${logs.length})`}
          </h2>
        </div>

        {logs.length === 0 ? (
          <p className="text-xs text-gray-400 py-4 text-center">
            {isAr ? "لا توجد طلبات مسجلة بعد في هذه الجلسة." : "No requests recorded yet."}
          </p>
        ) : (
          <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800 text-xs font-mono">
            {logs.map((entry) => (
              <div key={entry.id} className="py-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      entry.ok
                        ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {entry.status ?? "ERR"}
                  </span>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">{entry.method}</span>
                  <span className="text-gray-700 dark:text-gray-200 truncate" dir="ltr">
                    {entry.path}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-[11px] text-gray-400">
                  <span>{entry.latencyMs} ms</span>
                  <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
