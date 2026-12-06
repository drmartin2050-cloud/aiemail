/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { trackedFetch } from "./telemetry";

export type TempMailProvider = "mailtm" | "guerrilla";

export interface TempMailAccount {
  id: string;
  provider: TempMailProvider;
  address: string;
  label?: string;
  password?: string;
  token?: string;
  sidToken?: string;
  createdAt: string;
  lastCheckedAt?: string;
}

export interface TempMailMessageSummary {
  id: string;
  fromAddress: string;
  fromName: string;
  subject: string;
  intro: string;
  date: string;
  seen: boolean;
}

export interface TempMailMessageDetail extends TempMailMessageSummary {
  text: string;
  html: string;
  otpCodes: string[];
  verificationLinks: string[];
}

export interface TempMailVaultState {
  accounts: TempMailAccount[];
  activeAccountId: string | null;
}

const VAULT_STORAGE_KEY = "sm_temp_mail_vault_v1";

function randomChars(len: number): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const arr = new Uint8Array(len);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < len; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  let out = "";
  for (let i = 0; i < len; i++) {
    out += chars[arr[i] % chars.length];
  }
  return out;
}

function generateStrongPassword(): string {
  return `Sm#${randomChars(6)}!${randomChars(6).toUpperCase()}`;
}

export function loadTempMailVault(): TempMailVaultState {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.accounts)) {
        return {
          accounts: parsed.accounts,
          activeAccountId: parsed.activeAccountId || parsed.accounts[0]?.id || null
        };
      }
    }

    // Migrate legacy single Mail.tm credentials if present
    const legacyEmail = localStorage.getItem("mail_tm_email");
    const legacyToken = localStorage.getItem("mail_tm_token");
    const legacyPassword = localStorage.getItem("mail_tm_password");
    if (legacyEmail && (legacyToken || legacyPassword)) {
      const migrated: TempMailAccount = {
        id: `acc-${Date.now()}`,
        provider: "mailtm",
        address: legacyEmail,
        label: "Recovered Mail.tm",
        password: legacyPassword || undefined,
        token: legacyToken || undefined,
        createdAt: new Date().toISOString()
      };
      const state: TempMailVaultState = {
        accounts: [migrated],
        activeAccountId: migrated.id
      };
      saveTempMailVault(state);
      return state;
    }
  } catch {
    // ignore corrupt vault
  }
  return { accounts: [], activeAccountId: null };
}

export function saveTempMailVault(state: TempMailVaultState): void {
  try {
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function htmlToPlainText(rawHtml: string): string {
  if (!rawHtml) return "";
  return rawHtml
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractVerificationDetails(
  subject: string,
  plainText: string,
  html: string
): { otpCodes: string[]; verificationLinks: string[] } {
  const cleanBody = plainText && plainText.trim().length > 0 ? plainText : htmlToPlainText(html);
  const fullText = `${subject || ""}\n${cleanBody}`;

  // 1. Extract verification / confirmation / magic links from HTML hrefs + text
  const urlCandidates = new Set<string>();
  const hrefRegex = /href=["'](https?:\/\/[^"'\s<>]+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = hrefRegex.exec(html || "")) !== null) {
    urlCandidates.add(match[1].replace(/&amp;/g, "&"));
  }
  const textUrlRegex = /https?:\/\/[^\s<>"')\]]+/gi;
  while ((match = textUrlRegex.exec(fullText)) !== null) {
    urlCandidates.add(match[0].replace(/[.,;!?]+$/, ""));
  }

  const ignoreUrlPattern = /\.(png|jpg|jpeg|gif|svg|css|js|woff2?|ico)(\?|$)|unsubscribe|privacy-policy|terms-of-service|fonts\.googleapis/i;
  const verifyUrlPattern = /(verify|confirm|activate|token|magic|auth|login|signin|callback|otp|reset|code=|key=)/i;

  const prioritizedLinks: string[] = [];
  const otherLinks: string[] = [];
  for (const url of urlCandidates) {
    if (ignoreUrlPattern.test(url)) continue;
    if (verifyUrlPattern.test(url)) {
      prioritizedLinks.push(url);
    } else {
      otherLinks.push(url);
    }
  }
  const verificationLinks = [...prioritizedLinks, ...otherLinks].slice(0, 6);

  // 2. Extract contextual OTP / verification codes (avoiding years 1990-2035 & HTML noise)
  const candidates: string[] = [];
  const addCandidate = (token: string) => {
    const cleaned = token.trim();
    if (!cleaned || cleaned.length < 4 || cleaned.length > 10) return;
    if (/^\d{4}$/.test(cleaned)) {
      const yr = Number(cleaned);
      if (yr >= 1990 && yr <= 2035) return;
    }
    if (/^(0000|1234|9999)$/.test(cleaned)) return;
    if (!candidates.includes(cleaned)) {
      candidates.push(cleaned);
    }
  };

  // High-confidence contextual patterns
  const contextualPatterns = [
    /(?:verification\s+code|confirmation\s+code|security\s+code|one[- ]time\s+(?:password|code|pin)|passcode|auth(?:entication)?\s+code|login\s+code|verify\s+code|your\s+code|otp|pin|code|رمز\s*التحقق|كود\s*التحقق|رمز\s*التأكيد|كود\s*التفعيل|الرمز\s*السري|رمزك|الكود)\s*(?:is|هو|:|#|-|=|\s)*\s*([A-Z0-9]{4,8}|[A-Z]-\d{4,8})\b/gi,
    /\b(\d{5,8})\b(?=\s*(?:is your|is the|verification|confirm|otp|code|رمز|كود))/gi
  ];

  for (const regex of contextualPatterns) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(fullText)) !== null) {
      if (m[1]) addCandidate(m[1]);
    }
  }

  // Subject line standalone 5-8 digit code
  const subjectDigits = (subject || "").match(/\b\d{5,8}\b/g);
  if (subjectDigits) {
    subjectDigits.forEach(addCandidate);
  }

  // Fallback: standalone 5-8 digit codes on clean lines (not inside URLs)
  if (candidates.length === 0) {
    const textWithoutUrls = fullText.replace(/https?:\/\/\S+/g, " ");
    const standalone = textWithoutUrls.match(/(?:^|[\s:(\[])(\d{5,8})(?=$|[\s.)\]!,])/gm);
    if (standalone) {
      for (const raw of standalone) {
        const num = raw.replace(/\D/g, "");
        if (num) addCandidate(num);
      }
    }
  }

  return {
    otpCodes: candidates.slice(0, 4),
    verificationLinks
  };
}

export async function fetchMailTmDomains(): Promise<string[]> {
  const res = await trackedFetch("/api/temp-mail/mailtm/domains", { method: "GET" }, "temp-mail");
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !Array.isArray(data.domains) || data.domains.length === 0) {
    throw new Error(data?.error || "No active Mail.tm domains returned from server");
  }
  return data.domains;
}

export async function createMailTmAccount(options?: {
  prefix?: string;
  domain?: string;
  label?: string;
}): Promise<TempMailAccount> {
  const domains = await fetchMailTmDomains();
  const chosenDomain =
    options?.domain && domains.includes(options.domain) ? options.domain : domains[0];

  const cleanPrefix = (options?.prefix || `ws_${randomChars(8)}`)
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
  const address = `${cleanPrefix || `ws_${randomChars(8)}`}@${chosenDomain}`;
  const password = generateStrongPassword();

  const res = await trackedFetch(
    "/api/temp-mail/mailtm/register",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address, password })
    },
    "temp-mail"
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.token) {
    throw new Error(data?.error || "Failed to register real Mail.tm inbox");
  }

  return {
    id: `mailtm-${Date.now()}-${randomChars(4)}`,
    provider: "mailtm",
    address: data.account?.address || address,
    label: options?.label?.trim() || undefined,
    password,
    token: data.token,
    createdAt: new Date().toISOString()
  };
}

export async function loginMailTmAccount(
  address: string,
  password: string,
  label?: string
): Promise<TempMailAccount> {
  const cleanAddr = address.trim().toLowerCase();
  const res = await trackedFetch(
    "/api/temp-mail/mailtm/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: cleanAddr, password })
    },
    "temp-mail"
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.token) {
    throw new Error(data?.error || "Invalid Mail.tm email or password");
  }

  return {
    id: `mailtm-${Date.now()}-${randomChars(4)}`,
    provider: "mailtm",
    address: cleanAddr,
    label: label?.trim() || undefined,
    password,
    token: data.token,
    createdAt: new Date().toISOString()
  };
}

export async function refreshMailTmToken(account: TempMailAccount): Promise<TempMailAccount> {
  if (!account.password) {
    throw new Error("No password saved for this Mail.tm account");
  }
  const res = await trackedFetch(
    "/api/temp-mail/mailtm/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: account.address, password: account.password })
    },
    "temp-mail"
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.token) {
    throw new Error(data?.error || "Failed to refresh Mail.tm session token");
  }
  return {
    ...account,
    token: data.token
  };
}

export async function createGuerrillaAccount(label?: string): Promise<TempMailAccount> {
  const res = await trackedFetch(
    "/api/temp-mail/guerrilla/init",
    { method: "POST" },
    "temp-mail"
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.email_addr || !data?.sid_token) {
    throw new Error(data?.error || "Failed to initialize GuerrillaMail inbox");
  }
  return {
    id: `guerrilla-${Date.now()}-${randomChars(4)}`,
    provider: "guerrilla",
    address: data.email_addr,
    label: label?.trim() || undefined,
    sidToken: data.sid_token,
    createdAt: new Date().toISOString()
  };
}

export async function setGuerrillaAlias(
  account: TempMailAccount,
  alias: string
): Promise<TempMailAccount> {
  if (!account.sidToken) {
    throw new Error("Missing GuerrillaMail session token");
  }
  const res = await trackedFetch(
    "/api/temp-mail/guerrilla/set-user",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email_user: alias.trim(), sid_token: account.sidToken })
    },
    "temp-mail"
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.email_addr) {
    throw new Error(data?.error || "Failed to update GuerrillaMail alias");
  }
  return {
    ...account,
    address: data.email_addr,
    sidToken: data.sid_token || account.sidToken
  };
}

export async function fetchInboxMessages(
  account: TempMailAccount
): Promise<{ messages: TempMailMessageSummary[]; updatedAccount?: TempMailAccount }> {
  if (account.provider === "mailtm") {
    let currentAcc = account;
    if (!currentAcc.token && currentAcc.password) {
      currentAcc = await refreshMailTmToken(currentAcc);
    }
    if (!currentAcc.token) {
      throw new Error("Mail.tm account has no active token");
    }

    let res = await trackedFetch(
      "/api/temp-mail/mailtm/messages",
      {
        method: "GET",
        headers: { Authorization: `Bearer ${currentAcc.token}` }
      },
      "temp-mail"
    );

    if (res.status === 401 && currentAcc.password) {
      currentAcc = await refreshMailTmToken(currentAcc);
      res = await trackedFetch(
        "/api/temp-mail/mailtm/messages",
        {
          method: "GET",
          headers: { Authorization: `Bearer ${currentAcc.token}` }
        },
        "temp-mail"
      );
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `Mail.tm inbox fetch failed (${res.status})`);
    }

    const rawList = Array.isArray(data.messages) ? data.messages : [];
    const messages: TempMailMessageSummary[] = rawList.map((m: any) => ({
      id: String(m.id),
      fromAddress: m.from?.address || "unknown@sender",
      fromName: m.from?.name || m.from?.address || "Unknown Sender",
      subject: m.subject || "(No Subject)",
      intro: m.intro || "",
      date: m.createdAt || new Date().toISOString(),
      seen: Boolean(m.seen)
    }));

    return {
      messages,
      updatedAccount: currentAcc !== account ? { ...currentAcc, lastCheckedAt: new Date().toISOString() } : undefined
    };
  }

  // GuerrillaMail
  if (!account.sidToken) {
    throw new Error("GuerrillaMail session token missing");
  }
  const res = await trackedFetch(
    `/api/temp-mail/guerrilla/messages?sid_token=${encodeURIComponent(account.sidToken)}&offset=0`,
    { method: "GET" },
    "temp-mail"
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `GuerrillaMail inbox fetch failed (${res.status})`);
  }

  const rawList = Array.isArray(data.list) ? data.list : [];
  const messages: TempMailMessageSummary[] = rawList.map((m: any) => ({
    id: String(m.mail_id),
    fromAddress: m.mail_from || "unknown@sender",
    fromName: m.mail_from || "Unknown Sender",
    subject: m.mail_subject || "(No Subject)",
    intro: m.mail_excerpt || "",
    date: m.mail_timestamp
      ? new Date(Number(m.mail_timestamp) * 1000).toISOString()
      : new Date().toISOString(),
    seen: m.mail_read === 1 || m.mail_read === "1"
  }));

  return { messages };
}

export async function fetchMessageDetail(
  account: TempMailAccount,
  messageId: string
): Promise<{ detail: TempMailMessageDetail; updatedAccount?: TempMailAccount }> {
  if (account.provider === "mailtm") {
    let currentAcc = account;
    if (!currentAcc.token && currentAcc.password) {
      currentAcc = await refreshMailTmToken(currentAcc);
    }
    if (!currentAcc.token) {
      throw new Error("Missing Mail.tm token");
    }

    let res = await trackedFetch(
      `/api/temp-mail/mailtm/messages/${encodeURIComponent(messageId)}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${currentAcc.token}` }
      },
      "temp-mail"
    );

    if (res.status === 401 && currentAcc.password) {
      currentAcc = await refreshMailTmToken(currentAcc);
      res = await trackedFetch(
        `/api/temp-mail/mailtm/messages/${encodeURIComponent(messageId)}`,
        {
          method: "GET",
          headers: { Authorization: `Bearer ${currentAcc.token}` }
        },
        "temp-mail"
      );
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `Failed to read Mail.tm message (${res.status})`);
    }

    const htmlRaw = Array.isArray(data.html) ? data.html.join("\n") : String(data.html || "");
    const textRaw = String(data.text || "") || htmlToPlainText(htmlRaw);
    const subject = String(data.subject || "(No Subject)");
    const { otpCodes, verificationLinks } = extractVerificationDetails(subject, textRaw, htmlRaw);

    return {
      detail: {
        id: String(data.id || messageId),
        fromAddress: data.from?.address || "unknown@sender",
        fromName: data.from?.name || data.from?.address || "Unknown Sender",
        subject,
        intro: data.intro || textRaw.slice(0, 120),
        date: data.createdAt || new Date().toISOString(),
        seen: true,
        text: textRaw,
        html: htmlRaw,
        otpCodes,
        verificationLinks
      },
      updatedAccount: currentAcc !== account ? currentAcc : undefined
    };
  }

  // GuerrillaMail
  if (!account.sidToken) {
    throw new Error("GuerrillaMail session token missing");
  }
  const res = await trackedFetch(
    `/api/temp-mail/guerrilla/message?sid_token=${encodeURIComponent(account.sidToken)}&id=${encodeURIComponent(messageId)}`,
    { method: "GET" },
    "temp-mail"
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Failed to read GuerrillaMail message (${res.status})`);
  }

  const htmlRaw = String(data.mail_body || "");
  const textRaw = htmlToPlainText(htmlRaw);
  const subject = String(data.mail_subject || "(No Subject)");
  const { otpCodes, verificationLinks } = extractVerificationDetails(subject, textRaw, htmlRaw);

  return {
    detail: {
      id: String(data.mail_id || messageId),
      fromAddress: data.mail_from || "unknown@sender",
      fromName: data.mail_from || "Unknown Sender",
      subject,
      intro: data.mail_excerpt || textRaw.slice(0, 120),
      date: data.mail_timestamp
        ? new Date(Number(data.mail_timestamp) * 1000).toISOString()
        : new Date().toISOString(),
      seen: true,
      text: textRaw,
      html: htmlRaw,
      otpCodes,
      verificationLinks
    }
  };
}

export async function deleteMailTmMessage(account: TempMailAccount, messageId: string): Promise<void> {
  if (account.provider !== "mailtm" || !account.token) return;
  const res = await trackedFetch(
    `/api/temp-mail/mailtm/messages/${encodeURIComponent(messageId)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${account.token}` }
    },
    "temp-mail"
  );
  if (!res.ok) {
    throw new Error(`Failed to delete message (${res.status})`);
  }
}
