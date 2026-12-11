/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type TelemetryCategory = "ai" | "temp-mail" | "audit" | "telemetry" | "storage" | "system";

export interface TelemetryLogEntry {
  id: string;
  timestamp: string;
  method: string;
  path: string;
  status: number | null;
  latencyMs: number;
  ok: boolean;
  category: TelemetryCategory;
  detail?: string;
}

export interface StorageBreakdown {
  totalBytes: number;
  databaseBytes: number;
  tempMailBytes: number;
  chatAndTelemetryBytes: number;
  trashBytes: number;
  otherBytes: number;
  browserQuotaBytes: number | null;
  browserUsageBytes: number | null;
  keys: { key: string; bytes: number }[];
}

export interface PingTargetResult {
  id: string;
  name: string;
  url: string;
  reachable: boolean;
  status: number | null;
  latencyMs: number;
  error?: string;
}

export interface TelemetryPingResponse {
  ok: boolean;
  groqConfigured: boolean;
  checkedAt: string;
  targets: PingTargetResult[];
}

const LOGS_STORAGE_KEY = "sm_telemetry_logs";
const MAX_LOGS = 80;

type Listener = (logs: TelemetryLogEntry[]) => void;
const listeners = new Set<Listener>();

function loadStoredLogs(): TelemetryLogEntry[] {
  try {
    const raw = localStorage.getItem(LOGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let memoryLogs: TelemetryLogEntry[] = typeof window !== "undefined" ? loadStoredLogs() : [];

function notify() {
  for (const listener of listeners) {
    listener([...memoryLogs]);
  }
}

export function recordTelemetryLog(entry: Omit<TelemetryLogEntry, "id" | "timestamp">) {
  const fullEntry: TelemetryLogEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString()
  };
  memoryLogs = [fullEntry, ...memoryLogs].slice(0, MAX_LOGS);
  try {
    localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(memoryLogs));
  } catch {
    // Ignore storage quota errors
  }
  notify();
}

export function getTelemetryLogs(): TelemetryLogEntry[] {
  return [...memoryLogs];
}

export function subscribeTelemetry(listener: Listener): () => void {
  listeners.add(listener);
  listener([...memoryLogs]);
  return () => {
    listeners.delete(listener);
  };
}

export async function trackedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  category: TelemetryCategory = "system"
): Promise<Response> {
  const path = typeof input === "string" ? input : input.toString();
  const method = (init.method || "GET").toUpperCase();
  const start = performance.now();

  try {
    const response = await fetch(input, init);
    const latencyMs = Math.round(performance.now() - start);
    recordTelemetryLog({
      method,
      path,
      status: response.status,
      latencyMs,
      ok: response.ok,
      category,
      detail: response.ok ? "OK" : `HTTP ${response.status}`
    });
    return response;
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - start);
    recordTelemetryLog({
      method,
      path,
      status: null,
      latencyMs,
      ok: false,
      category,
      detail: err?.message || "Network error"
    });
    throw err;
  }
}

export async function fetchTelemetryPing(): Promise<TelemetryPingResponse> {
  const headers: Record<string, string> = {};
  let hasLocalAi = false;
  try {
    const activeGroq = localStorage.getItem("sm_active_groq_token")?.trim();
    if (activeGroq) {
      headers["x-groq-api-key"] = activeGroq;
      hasLocalAi = true;
    }
    const activeAiToken = localStorage.getItem("sm_active_ai_token")?.trim();
    const activeAiProvider = localStorage.getItem("sm_active_ai_provider")?.trim();
    const activeAiBase = localStorage.getItem("sm_active_ai_base_url")?.trim();
    if (activeAiToken) {
      headers["x-ai-api-key"] = activeAiToken;
      if (activeAiProvider) headers["x-ai-provider"] = activeAiProvider;
      if (activeAiBase) headers["x-ai-base-url"] = activeAiBase;
      hasLocalAi = true;
    }
  } catch {
    // Ignore
  }
  const res = await trackedFetch("/api/telemetry/ping", { method: "GET", headers }, "telemetry");
  const ct = res.headers.get("content-type") || "";
  if (!res.ok || !ct.includes("application/json")) {
    throw new Error(
      `نقطة الخادم /api/telemetry/ping غير نشطة على هذه الاستضافة (${res.status}).${hasLocalAi ? " (مفتاح الذكاء الاصطناعي محفوظ محلياً)" : ""}`
    );
  }
  return await res.json();
}

export async function measureRealStorage(): Promise<StorageBreakdown> {
  let databaseBytes = 0;
  let tempMailBytes = 0;
  let chatAndTelemetryBytes = 0;
  let trashBytes = 0;
  let otherBytes = 0;
  const keys: { key: string; bytes: number }[] = [];

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    const value = localStorage.getItem(key) || "";
    const bytes = (key.length + value.length) * 2;
    keys.push({ key, bytes });

    if (
      key === "sm_bookmarks" ||
      key === "sm_emails" ||
      key === "sm_folders" ||
      key === "sm_tags" ||
      key === "sm_ai_prompts" ||
      key === "sm_api_tokens"
    ) {
      databaseBytes += bytes;
    } else if (key.startsWith("sm_temp_mail") || key.startsWith("mail_tm_") || key === "temp_mail_history") {
      tempMailBytes += bytes;
    } else if (key === "sm_chat_logs" || key === LOGS_STORAGE_KEY || key.startsWith("qr_gen_count_")) {
      chatAndTelemetryBytes += bytes;
    } else if (key.startsWith("sm_trash_")) {
      trashBytes += bytes;
    } else {
      otherBytes += bytes;
    }
  }

  keys.sort((a, b) => b.bytes - a.bytes);

  let browserQuotaBytes: number | null = null;
  let browserUsageBytes: number | null = null;
  if (typeof navigator !== "undefined" && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      browserQuotaBytes = typeof est.quota === "number" ? est.quota : null;
      browserUsageBytes = typeof est.usage === "number" ? est.usage : null;
    } catch {
      // Ignore if unsupported
    }
  }

  return {
    totalBytes: databaseBytes + tempMailBytes + chatAndTelemetryBytes + trashBytes + otherBytes,
    databaseBytes,
    tempMailBytes,
    chatAndTelemetryBytes,
    trashBytes,
    otherBytes,
    browserQuotaBytes,
    browserUsageBytes,
    keys
  };
}

export function clearNonEssentialCache(): number {
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (k === "sm_chat_logs" || k === LOGS_STORAGE_KEY || k.startsWith("qr_gen_count_")) {
      keysToRemove.push(k);
    }
  }
  for (const k of keysToRemove) {
    localStorage.removeItem(k);
  }
  memoryLogs = [];
  notify();
  return keysToRemove.length;
}
