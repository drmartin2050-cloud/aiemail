/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type N8nTriggerEvent =
  | "manual"
  | "bookmark.created"
  | "email.created"
  | "links.audited"
  | "workspace.snapshot";

export interface N8nWebhookConfig {
  id: string;
  name: string;
  webhookUrl: string;
  method: "POST" | "GET";
  event: N8nTriggerEvent;
  headerName?: string;
  headerValue?: string;
  enabled: boolean;
  directBrowserFallback?: boolean;
  lastTriggeredAt?: string;
  lastStatus?: number | null;
  lastLatencyMs?: number;
  lastOk?: boolean;
}

export interface N8nExecutionLog {
  id: string;
  webhookId: string;
  webhookName: string;
  event: N8nTriggerEvent;
  ok: boolean;
  status: number | null;
  latencyMs: number;
  responseSnippet: string;
  executedAt: string;
}

export interface N8nQueuedItem {
  id: string;
  type: "bookmark" | "email";
  receivedAt: string;
  sourceWorkflow?: string;
  data: Record<string, any>;
}

const WEBHOOKS_STORAGE_KEY = "sm_n8n_webhooks_v1";
const LOGS_STORAGE_KEY = "sm_n8n_logs_v1";
const INBOUND_SECRET_STORAGE_KEY = "sm_n8n_inbound_secret";

export function loadN8nWebhooks(): N8nWebhookConfig[] {
  try {
    const raw = localStorage.getItem(WEBHOOKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveN8nWebhooks(list: N8nWebhookConfig[]): void {
  try {
    localStorage.setItem(WEBHOOKS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors
  }
}

export function loadN8nLogs(): N8nExecutionLog[] {
  try {
    const raw = localStorage.getItem(LOGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function appendN8nLog(entry: N8nExecutionLog): void {
  try {
    const prev = loadN8nLogs();
    const next = [entry, ...prev].slice(0, 40);
    localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
}

export function clearN8nLogs(): void {
  localStorage.removeItem(LOGS_STORAGE_KEY);
}

export function getSavedInboundSecret(): string {
  try {
    return (localStorage.getItem(INBOUND_SECRET_STORAGE_KEY) || "").trim();
  } catch {
    return "";
  }
}

export function setSavedInboundSecret(secret: string): void {
  const clean = secret.trim();
  if (!clean) {
    localStorage.removeItem(INBOUND_SECRET_STORAGE_KEY);
  } else {
    localStorage.setItem(INBOUND_SECRET_STORAGE_KEY, clean);
  }
}

function isLocalHostnameUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    const h = u.hostname.toLowerCase();
    return h === "localhost" || h === "127.0.0.1" || h.endsWith(".local");
  } catch {
    return false;
  }
}

export async function triggerN8nWebhook(
  config: N8nWebhookConfig,
  eventName: N8nTriggerEvent,
  payload: Record<string, any>
): Promise<{ ok: boolean; status: number | null; latencyMs: number; responseBody: any; error?: string }> {
  const headers: Record<string, string> = {};
  if (config.headerName?.trim() && config.headerValue?.trim()) {
    headers[config.headerName.trim()] = config.headerValue.trim();
  }

  const envelope = {
    source: "smart-workspace-manager",
    event: eventName,
    triggeredAt: new Date().toISOString(),
    data: payload
  };

  let result: { ok: boolean; status: number | null; latencyMs: number; responseBody: any; error?: string } | null = null;
  const shouldUseDirect = Boolean(config.directBrowserFallback && isLocalHostnameUrl(config.webhookUrl));

  if (!shouldUseDirect) {
    try {
      const resp = await fetch("/api/n8n/trigger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: config.webhookUrl,
          method: config.method,
          headers,
          payload: envelope
        })
      });
      const ct = resp.headers.get("content-type") || "";
      if (ct.includes("application/json") && resp.status !== 404 && resp.status !== 405) {
        const json = await resp.json().catch(() => ({}));
        result = {
          ok: Boolean(json?.ok),
          status: typeof json?.status === "number" ? json.status : null,
          latencyMs: Number(json?.latencyMs || 0),
          responseBody: json?.responseBody ?? json,
          ...(json?.error ? { error: String(json.error) } : {})
        };
      }
    } catch {
      // Static host fallback below
    }
  }

  if (!result) {
    const start = Date.now();
    try {
      const directResp = await fetch(config.webhookUrl, {
        method: config.method,
        headers: {
          ...headers,
          ...(config.method === "POST" ? { "Content-Type": "application/json" } : {})
        },
        ...(config.method === "POST" ? { body: JSON.stringify(envelope) } : {})
      });
      const text = await directResp.text();
      let body: any = text;
      try {
        body = text ? JSON.parse(text) : {};
      } catch {
        body = text;
      }
      result = {
        ok: directResp.ok,
        status: directResp.status,
        latencyMs: Date.now() - start,
        responseBody: body,
        ...(!directResp.ok ? { error: `HTTP ${directResp.status}` } : {})
      };
    } catch (err: any) {
      result = {
        ok: false,
        status: null,
        latencyMs: Date.now() - start,
        responseBody: null,
        error: err?.message || "Direct browser webhook request blocked or failed (check CORS or n8n URL)"
      };
    }
  }

  const snippetRaw = result.error
    ? result.error
    : typeof result.responseBody === "string"
    ? result.responseBody
    : JSON.stringify(result.responseBody ?? {});

  appendN8nLog({
    id: `n8nlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    webhookId: config.id,
    webhookName: config.name,
    event: eventName,
    ok: result.ok,
    status: result.status,
    latencyMs: result.latencyMs,
    responseSnippet: snippetRaw.slice(0, 260),
    executedAt: new Date().toISOString()
  });

  // Persist last status on matching saved webhook
  const all = loadN8nWebhooks().map((w) =>
    w.id === config.id
      ? {
          ...w,
          lastTriggeredAt: new Date().toISOString(),
          lastStatus: result!.status,
          lastLatencyMs: result!.latencyMs,
          lastOk: result!.ok
        }
      : w
  );
  saveN8nWebhooks(all);

  return result;
}

export async function fireN8nEvent(
  eventName: N8nTriggerEvent,
  payload: Record<string, any>
): Promise<void> {
  const hooks = loadN8nWebhooks().filter((h) => h.enabled && h.event === eventName && h.webhookUrl.trim());
  if (hooks.length === 0) return;
  await Promise.allSettled(hooks.map((hook) => triggerN8nWebhook(hook, eventName, payload)));
}

export async function fetchN8nServerStatus(): Promise<{
  available: boolean;
  hasEnvSecret: boolean;
  configured: boolean;
  queueCount: number;
}> {
  try {
    const resp = await fetch("/api/n8n/status");
    const ct = resp.headers.get("content-type") || "";
    if (!resp.ok || !ct.includes("application/json")) {
      return { available: false, hasEnvSecret: false, configured: false, queueCount: 0 };
    }
    const data = await resp.json();
    return {
      available: true,
      hasEnvSecret: Boolean(data?.hasEnvSecret),
      configured: Boolean(data?.configured),
      queueCount: Number(data?.queueCount || 0)
    };
  } catch {
    return { available: false, hasEnvSecret: false, configured: false, queueCount: 0 };
  }
}

export async function claimN8nInboundSecret(
  secret: string,
  currentSecret?: string
): Promise<{ ok: boolean; error?: string }> {
  const resp = await fetch("/api/n8n/claim-secret", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, ...(currentSecret ? { currentSecret } : {}) })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    return { ok: false, error: data?.error || `HTTP ${resp.status}` };
  }
  return { ok: true };
}

export async function fetchN8nInboundQueue(secret: string): Promise<N8nQueuedItem[]> {
  const resp = await fetch("/api/n8n/queue", {
    headers: { "x-n8n-secret": secret }
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data?.error || `HTTP ${resp.status}`);
  }
  return Array.isArray(data?.items) ? data.items : [];
}

export async function ackN8nInboundQueue(
  secret: string,
  ids: string[],
  clearAll: boolean = false
): Promise<void> {
  const resp = await fetch("/api/n8n/queue/ack", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-n8n-secret": secret
    },
    body: JSON.stringify({ ids, clearAll })
  });
  if (!resp.ok) {
    const data = await resp.json().catch(() => ({}));
    throw new Error(data?.error || `HTTP ${resp.status}`);
  }
}

export function buildSampleN8nWorkflowJson(appOrigin: string, secretValue: string): string {
  const inboundEndpoint = `${appOrigin.replace(/\/+$/, "")}/api/n8n/inbound`;
  const template = {
    name: "Smart Workspace Manager <-> n8n Bridge",
    nodes: [
      {
        parameters: {
          httpMethod: "POST",
          path: "smart-workspace-events",
          responseMode: "onReceived",
          options: {}
        },
        id: "webhook-trigger-node",
        name: "1. Receive App Event (Webhook)",
        type: "n8n-nodes-base.webhook",
        typeVersion: 2,
        position: [260, 260]
      },
      {
        parameters: {
          method: "POST",
          url: inboundEndpoint,
          sendHeaders: true,
          headerParameters: {
            parameters: [
              {
                name: "x-n8n-secret",
                value: secretValue || "YOUR_N8N_SECRET"
              },
              {
                name: "Content-Type",
                value: "application/json"
              }
            ]
          },
          sendBody: true,
          specifyBody: "json",
          jsonBody:
            '{\n  "action": "push-bookmark",\n  "workflowName": "n8n Automation",\n  "data": {\n    "url": "https://n8n.io/workflows",\n    "title": "n8n Official Workflows",\n    "category": "TECH",\n    "tags": ["n8n", "automation"]\n  }\n}',
          options: {}
        },
        id: "http-push-back-node",
        name: "2. Push Bookmark Back to App",
        type: "n8n-nodes-base.httpRequest",
        typeVersion: 4.2,
        position: [540, 260]
      }
    ],
    connections: {
      "1. Receive App Event (Webhook)": {
        main: [
          [
            {
              node: "2. Push Bookmark Back to App",
              type: "main",
              index: 0
            }
          ]
        ]
      }
    },
    active: false,
    settings: {
      executionOrder: "v1"
    }
  };
  return JSON.stringify(template, null, 2);
}
