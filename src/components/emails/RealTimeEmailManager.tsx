/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Mail,
  Copy,
  CheckCircle2,
  RefreshCw,
  Trash2,
  KeyRound,
  Plus,
  LogIn,
  ShieldCheck,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  Radio,
  Inbox,
  Code2,
  FileText
} from "lucide-react";
import {
  TempMailAccount,
  TempMailMessageSummary,
  TempMailMessageDetail,
  TempMailVaultState,
  loadTempMailVault,
  saveTempMailVault,
  fetchMailTmDomains,
  createMailTmAccount,
  loginMailTmAccount,
  createGuerrillaAccount,
  setGuerrillaAlias,
  fetchInboxMessages,
  fetchMessageDetail,
  deleteMailTmMessage
} from "../../services/tempMail";

interface RealTimeEmailManagerProps {
  language: "ar" | "en";
}

export function RealTimeEmailManager({ language }: RealTimeEmailManagerProps) {
  const isAr = language === "ar";

  const [vault, setVault] = useState<TempMailVaultState>(() => loadTempMailVault());
  const activeAccount =
    vault.accounts.find((a) => a.id === vault.activeAccountId) || vault.accounts[0] || null;

  const [availableDomains, setAvailableDomains] = useState<string[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<string>("");
  const [customPrefix, setCustomPrefix] = useState<string>("");
  const [accountLabel, setAccountLabel] = useState<string>("");

  const [showLoginForm, setShowLoginForm] = useState(false);
  const [loginAddress, setLoginAddress] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLabel, setLoginLabel] = useState("");

  const [showAliasEditor, setShowAliasEditor] = useState(false);
  const [guerrillaAlias, setGuerrillaAliasInput] = useState("");

  const [messages, setMessages] = useState<TempMailMessageSummary[]>([]);
  const [selectedMessage, setSelectedMessage] = useState<TempMailMessageDetail | null>(null);
  const [viewMode, setViewMode] = useState<"html" | "text">("html");
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  const [isPolling, setIsPolling] = useState(true);
  const [isCheckingInbox, setIsCheckingInbox] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isLoadingMessage, setIsLoadingMessage] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);

  // Refs prevent stale closures during setInterval polling
  const activeAccountRef = useRef<TempMailAccount | null>(activeAccount);
  const seenMessageIdsRef = useRef<Set<string>>(new Set());
  const selectedMessageIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeAccountRef.current = activeAccount;
  }, [activeAccount]);

  useEffect(() => {
    selectedMessageIdRef.current = selectedMessage?.id || null;
  }, [selectedMessage]);

  const commitVault = useCallback((updater: (prev: TempMailVaultState) => TempMailVaultState) => {
    setVault((prev) => {
      const next = updater(prev);
      saveTempMailVault(next);
      return next;
    });
  }, []);

  // Load live Mail.tm domains on mount
  useEffect(() => {
    let mounted = true;
    fetchMailTmDomains()
      .then((domains) => {
        if (!mounted) return;
        setAvailableDomains(domains);
        setSelectedDomain((prev) => (prev && domains.includes(prev) ? prev : domains[0] || ""));
      })
      .catch(() => {
        // Handled when user triggers Mail.tm creation if offline
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-create initial Mail.tm inbox ONLY if vault is completely empty on first launch
  useEffect(() => {
    if (vault.accounts.length === 0 && !isCreating) {
      setIsCreating(true);
      createMailTmAccount({ label: isAr ? "الحساب الرئيسي" : "Primary Inbox" })
        .then((acc) => {
          commitVault(() => ({
            accounts: [acc],
            activeAccountId: acc.id
          }));
        })
        .catch((err: any) => {
          setErrorMsg(err?.message || (isAr ? "تعذر إنشاء بريد مبدئي تلقائياً" : "Could not create initial inbox"));
        })
        .finally(() => setIsCreating(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyValue = (text: string, id: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const openMessageById = useCallback(
    async (acc: TempMailAccount, msgId: string) => {
      setIsLoadingMessage(true);
      try {
        const { detail, updatedAccount } = await fetchMessageDetail(acc, msgId);
        if (updatedAccount) {
          commitVault((prev) => ({
            ...prev,
            accounts: prev.accounts.map((a) => (a.id === updatedAccount.id ? updatedAccount : a))
          }));
        }
        setSelectedMessage(detail);
        setViewMode(detail.html && detail.html.trim().length > 0 ? "html" : "text");
      } catch (err: any) {
        setErrorMsg(err?.message || (isAr ? "تعذر قراءة الرسالة" : "Failed to read message"));
      } finally {
        setIsLoadingMessage(false);
      }
    },
    [commitVault, isAr]
  );

  const pollActiveInbox = useCallback(async () => {
    const acc = activeAccountRef.current;
    if (!acc) return;

    setIsCheckingInbox(true);
    try {
      const { messages: latest, updatedAccount } = await fetchInboxMessages(acc);
      if (updatedAccount) {
        commitVault((prev) => ({
          ...prev,
          accounts: prev.accounts.map((a) => (a.id === updatedAccount.id ? updatedAccount : a))
        }));
      }

      const sorted = [...latest].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      );
      setMessages(sorted);
      setLastCheckedAt(new Date().toLocaleTimeString());
      setErrorMsg(null);

      // Detect newly arrived message for the active inbox
      const newlyArrived = sorted.filter((m) => !seenMessageIdsRef.current.has(m.id));
      sorted.forEach((m) => seenMessageIdsRef.current.add(m.id));

      if (newlyArrived.length > 0) {
        const newest = newlyArrived[0];
        await openMessageById(updatedAccount || acc, newest.id);
      } else if (!selectedMessageIdRef.current && sorted.length > 0) {
        await openMessageById(updatedAccount || acc, sorted[0].id);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? "تعذر تحديث صندوق الوارد" : "Failed to check inbox"));
    } finally {
      setIsCheckingInbox(false);
    }
  }, [commitVault, isAr, openMessageById]);

  // Reset message view and poll immediately whenever active account changes
  useEffect(() => {
    seenMessageIdsRef.current = new Set();
    setMessages([]);
    setSelectedMessage(null);
    setErrorMsg(null);
    if (activeAccount) {
      pollActiveInbox();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAccount?.id]);

  // Live auto-poll interval
  useEffect(() => {
    if (!isPolling || !activeAccount) return;
    const timer = setInterval(() => {
      pollActiveInbox();
    }, 3500);
    return () => clearInterval(timer);
  }, [isPolling, activeAccount?.id, pollActiveInbox]);

  const handleCreateMailTm = async () => {
    setIsCreating(true);
    setErrorMsg(null);
    setStatusNote(null);
    try {
      const acc = await createMailTmAccount({
        prefix: customPrefix || undefined,
        domain: selectedDomain || undefined,
        label: accountLabel || undefined
      });
      commitVault((prev) => ({
        accounts: [acc, ...prev.accounts],
        activeAccountId: acc.id
      }));
      setCustomPrefix("");
      setAccountLabel("");
      setStatusNote(
        isAr
          ? `تم إنشاء حساب Mail.tm حقيقي جديد: ${acc.address}`
          : `Created real Mail.tm inbox: ${acc.address}`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? "فشل إنشاء حساب Mail.tm" : "Failed to create Mail.tm account"));
    } finally {
      setIsCreating(false);
    }
  };

  const handleCreateGuerrilla = async () => {
    setIsCreating(true);
    setErrorMsg(null);
    setStatusNote(null);
    try {
      const acc = await createGuerrillaAccount(accountLabel || undefined);
      commitVault((prev) => ({
        accounts: [acc, ...prev.accounts],
        activeAccountId: acc.id
      }));
      setAccountLabel("");
      setStatusNote(
        isAr
          ? `تم إنشاء صندوق GuerrillaMail جديد: ${acc.address}`
          : `Created GuerrillaMail inbox: ${acc.address}`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? "فشل إنشاء GuerrillaMail" : "Failed to create GuerrillaMail inbox"));
    } finally {
      setIsCreating(false);
    }
  };

  const handleLoginMailTm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginAddress.trim() || !loginPassword.trim()) return;
    setIsLoggingIn(true);
    setErrorMsg(null);
    setStatusNote(null);
    try {
      const loggedAcc = await loginMailTmAccount(loginAddress, loginPassword, loginLabel);
      commitVault((prev) => {
        const existingIdx = prev.accounts.findIndex(
          (a) => a.provider === "mailtm" && a.address.toLowerCase() === loggedAcc.address.toLowerCase()
        );
        if (existingIdx >= 0) {
          const updatedList = [...prev.accounts];
          updatedList[existingIdx] = {
            ...updatedList[existingIdx],
            password: loggedAcc.password,
            token: loggedAcc.token,
            label: loggedAcc.label || updatedList[existingIdx].label
          };
          return {
            accounts: updatedList,
            activeAccountId: updatedList[existingIdx].id
          };
        }
        return {
          accounts: [loggedAcc, ...prev.accounts],
          activeAccountId: loggedAcc.id
        };
      });
      setLoginAddress("");
      setLoginPassword("");
      setLoginLabel("");
      setShowLoginForm(false);
      setStatusNote(
        isAr
          ? `تم تسجيل الدخول إلى ${loggedAcc.address} واستعادة صندوقه بنجاح`
          : `Logged back into ${loggedAcc.address} successfully`
      );
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? "بيانات الدخول غير صحيحة" : "Login failed"));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSaveGuerrillaAlias = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAccount || activeAccount.provider !== "guerrilla" || !guerrillaAlias.trim()) return;
    setIsCreating(true);
    setErrorMsg(null);
    try {
      const updated = await setGuerrillaAlias(activeAccount, guerrillaAlias);
      commitVault((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) => (a.id === updated.id ? updated : a))
      }));
      setShowAliasEditor(false);
      setGuerrillaAliasInput("");
      setStatusNote(isAr ? `تم تغيير العنوان إلى ${updated.address}` : `Updated address to ${updated.address}`);
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? "تعذر تغيير الاسم" : "Failed to set alias"));
    } finally {
      setIsCreating(false);
    }
  };

  const handleRemoveAccount = (accId: string) => {
    commitVault((prev) => {
      const remaining = prev.accounts.filter((a) => a.id !== accId);
      const nextActive =
        prev.activeAccountId === accId ? remaining[0]?.id || null : prev.activeAccountId;
      return {
        accounts: remaining,
        activeAccountId: nextActive
      };
    });
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!activeAccount) return;
    if (activeAccount.provider === "mailtm") {
      try {
        await deleteMailTmMessage(activeAccount, msgId);
      } catch (err: any) {
        setErrorMsg(err?.message || "Delete failed");
        return;
      }
    }
    setMessages((prev) => prev.filter((m) => m.id !== msgId));
    if (selectedMessage?.id === msgId) {
      setSelectedMessage(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Real Provider Creation Bar */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md shadow-indigo-500/20">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                {isAr ? "خزنة البريد المؤقت الحقيقي" : "Real Multi-Account Temp Mail Vault"}
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  Mail.tm + GuerrillaMail
                </span>
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {isAr
                  ? "أنشئ عناوين حقيقية متعددة، بدّل بينها بحرية، وسجّل الدخول مجدداً لأي بريد لاستقبال الأكواد وروابط التفعيل."
                  : "Create multiple real mailboxes, switch anytime, re-login with saved credentials, and capture OTPs & verification links live."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsPolling((p) => !p)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition ${
                isPolling
                  ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                  : "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300"
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${isPolling ? "animate-pulse" : ""}`} />
              {isPolling
                ? isAr
                  ? "الاستماع التلقائي مفعل"
                  : "Live Listening ON"
                : isAr
                ? "الاستماع متوقف"
                : "Listening Paused"}
            </button>

            <button
              type="button"
              onClick={() => setShowLoginForm((v) => !v)}
              className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition"
            >
              <LogIn className="w-3.5 h-3.5 text-indigo-500" />
              {isAr ? "تسجيل دخول لحساب Mail.tm" : "Sign in Existing Mail.tm"}
            </button>
          </div>
        </div>

        {/* Create New Real Account Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-gray-100 dark:border-gray-800">
          <input
            type="text"
            value={customPrefix}
            onChange={(e) => setCustomPrefix(e.target.value)}
            placeholder={isAr ? "اسم البريد (اختياري، مثل ahmed_dev)" : "Custom prefix (optional)"}
            className="md:col-span-3 px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:border-indigo-500"
          />
          <select
            value={selectedDomain}
            onChange={(e) => setSelectedDomain(e.target.value)}
            className="md:col-span-3 px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:border-indigo-500"
          >
            {availableDomains.length === 0 ? (
              <option value="">{isAr ? "نطاق Mail.tm تلقائي..." : "Auto active Mail.tm domain"}</option>
            ) : (
              availableDomains.map((dom) => (
                <option key={dom} value={dom}>
                  @{dom}
                </option>
              ))
            )}
          </select>
          <input
            type="text"
            value={accountLabel}
            onChange={(e) => setAccountLabel(e.target.value)}
            placeholder={isAr ? "وصف الحساب (مثل GitHub أو Canva)" : "Label (e.g. GitHub, Vercel)"}
            className="md:col-span-2 px-3 py-2 text-xs rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            disabled={isCreating}
            onClick={handleCreateMailTm}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            {isCreating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            {isAr ? "جديد (Mail.tm)" : "New Mail.tm"}
          </button>
          <button
            type="button"
            disabled={isCreating}
            onClick={handleCreateGuerrilla}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
          >
            {isCreating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            {isAr ? "جديد (Guerrilla)" : "New GuerrillaMail"}
          </button>
        </div>

        {/* Sign in to existing Mail.tm account form */}
        {showLoginForm && (
          <form
            onSubmit={handleLoginMailTm}
            className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900 grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center"
          >
            <input
              type="email"
              required
              value={loginAddress}
              onChange={(e) => setLoginAddress(e.target.value)}
              placeholder={isAr ? "البريد الإلكتروني الكامل (Mail.tm)" : "Full Mail.tm email address"}
              className="md:col-span-4 px-3 py-2 text-xs rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none"
            />
            <input
              type="text"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder={isAr ? "كلمة مرور الحساب" : "Account password"}
              className="md:col-span-3 px-3 py-2 text-xs rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none"
            />
            <input
              type="text"
              value={loginLabel}
              onChange={(e) => setLoginLabel(e.target.value)}
              placeholder={isAr ? "تسمية اختيارية" : "Optional label"}
              className="md:col-span-2 px-3 py-2 text-xs rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white outline-none"
            />
            <button
              type="submit"
              disabled={isLoggingIn}
              className="md:col-span-3 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              {isLoggingIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
              {isAr ? "دخول وفتح الصندوق" : "Restore & Open Inbox"}
            </button>
          </form>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 px-3 py-2.5 rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusNote && (
          <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 px-3 py-2.5 rounded-xl">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusNote}</span>
          </div>
        )}
      </div>

      {/* Saved Accounts Vault Switcher */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            {isAr
              ? `الحسابات المحفوظة في الخزنة (${vault.accounts.length})`
              : `Saved Accounts Vault (${vault.accounts.length})`}
          </h3>
          {lastCheckedAt && (
            <span className="text-[11px] text-gray-400">
              {isAr ? `آخر فحص: ${lastCheckedAt}` : `Last checked: ${lastCheckedAt}`}
            </span>
          )}
        </div>

        {vault.accounts.length === 0 ? (
          <div className="text-xs text-gray-500 py-4 text-center">
            {isCreating
              ? isAr
                ? "جارٍ إنشاء أول صندوق بريد حقيقي..."
                : "Creating your first real inbox..."
              : isAr
              ? "لا توجد حسابات بعد — اضغط جديد (Mail.tm) أو (Guerrilla)."
              : "No accounts yet — create a real Mail.tm or GuerrillaMail inbox above."}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {vault.accounts.map((acc) => {
              const isActive = activeAccount?.id === acc.id;
              const isPwVisible = Boolean(revealedPasswords[acc.id]);
              return (
                <div
                  key={acc.id}
                  onClick={() =>
                    commitVault((prev) => ({
                      ...prev,
                      activeAccountId: acc.id
                    }))
                  }
                  className={`cursor-pointer rounded-xl p-3 border transition ${
                    isActive
                      ? "border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/25 ring-1 ring-indigo-500/30"
                      : "border-gray-200 dark:border-gray-800 bg-gray-50/60 dark:bg-gray-800/40 hover:border-gray-300 dark:hover:border-gray-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                            acc.provider === "mailtm"
                              ? "bg-indigo-600 text-white"
                              : "bg-amber-600 text-white"
                          }`}
                        >
                          {acc.provider === "mailtm" ? "Mail.tm" : "Guerrilla"}
                        </span>
                        {acc.label && (
                          <span className="text-[11px] font-semibold text-gray-700 dark:text-gray-200 truncate">
                            {acc.label}
                          </span>
                        )}
                      </div>
                      <p className="font-mono text-xs font-bold text-gray-900 dark:text-white truncate" dir="ltr">
                        {acc.address}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => copyValue(acc.address, `addr-${acc.id}`)}
                        title={isAr ? "نسخ البريد" : "Copy address"}
                        className="p-1.5 rounded-lg text-gray-500 hover:text-indigo-600 hover:bg-white dark:hover:bg-gray-800"
                      >
                        {copiedId === `addr-${acc.id}` ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveAccount(acc.id)}
                        title={isAr ? "حذف من الخزنة" : "Remove from vault"}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-white dark:hover:bg-gray-800"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {acc.password && (
                    <div
                      className="mt-2 pt-2 border-t border-gray-200/70 dark:border-gray-700/60 flex items-center justify-between gap-2 text-[11px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="font-mono text-gray-500 dark:text-gray-400 truncate" dir="ltr">
                        {isPwVisible ? acc.password : "••••••••••••"}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedPasswords((prev) => ({ ...prev, [acc.id]: !prev[acc.id] }))
                          }
                          className="p-1 rounded text-gray-500 hover:text-gray-800 dark:hover:text-gray-200"
                          title={isPwVisible ? "Hide password" : "Show password"}
                        >
                          {isPwVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyValue(acc.password || "", `pw-${acc.id}`)}
                          className="p-1 rounded text-gray-500 hover:text-indigo-600"
                          title={isAr ? "نسخ كلمة المرور" : "Copy password"}
                        >
                          {copiedId === `pw-${acc.id}` ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Account Banner & Live Inbox Split Pane */}
      {activeAccount && (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4 border-b border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {isAr ? "البريد النشط حالياً للاستقبال:" : "Active Receiving Address:"}
                </p>
                <p className="font-mono text-sm font-bold text-gray-900 dark:text-white truncate" dir="ltr">
                  {activeAccount.address}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeAccount.provider === "guerrilla" && (
                <button
                  type="button"
                  onClick={() => setShowAliasEditor((v) => !v)}
                  className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/30"
                >
                  {isAr ? "تغيير الاسم" : "Change Alias"}
                </button>
              )}

              <button
                type="button"
                onClick={() => copyValue(activeAccount.address, "active-address")}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                {copiedId === "active-address" ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedId === "active-address"
                  ? isAr
                    ? "تم النسخ"
                    : "Copied"
                  : isAr
                  ? "نسخ العنوان"
                  : "Copy Email"}
              </button>

              <button
                type="button"
                disabled={isCheckingInbox}
                onClick={pollActiveInbox}
                className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 text-xs font-semibold flex items-center gap-1.5 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCheckingInbox ? "animate-spin" : ""}`} />
                {isAr ? "تحديث الوارد" : "Refresh"}
              </button>
            </div>
          </div>

          {showAliasEditor && activeAccount.provider === "guerrilla" && (
            <form
              onSubmit={handleSaveGuerrillaAlias}
              className="px-4 py-3 bg-amber-50/70 dark:bg-amber-950/20 border-b border-amber-200 dark:border-amber-900 flex flex-wrap items-center gap-2"
            >
              <input
                type="text"
                required
                value={guerrillaAlias}
                onChange={(e) => setGuerrillaAliasInput(e.target.value)}
                placeholder={isAr ? "أدخل الاسم الجديد قبل @" : "Enter new prefix before @"}
                className="flex-1 min-w-[180px] px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-gray-900 border border-amber-300 dark:border-amber-700 text-gray-900 dark:text-white outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
              >
                {isAr ? "حفظ العنوان الجديد" : "Apply Alias"}
              </button>
            </form>
          )}

          {/* Split Inbox + Reader */}
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[430px]">
            {/* Left List */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-e border-gray-200 dark:border-gray-800 divide-y divide-gray-100 dark:divide-gray-800 max-h-[540px] overflow-y-auto">
              {messages.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <Inbox className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto" />
                  <p className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                    {isAr ? "صندوق الوارد فارغ حالياً" : "Inbox is currently empty"}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {isAr
                      ? "انسخ العنوان أعلاه واستخدمه للتسجيل في أي موقع؛ ستظهر رسائل التفعيل والأكواد هنا فوراً."
                      : "Copy the email above and sign up anywhere; real verification emails & OTPs will appear here."}
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isSel = selectedMessage?.id === msg.id;
                  return (
                    <div
                      key={msg.id}
                      onClick={() => openMessageById(activeAccount, msg.id)}
                      className={`p-3.5 cursor-pointer transition ${
                        isSel
                          ? "bg-indigo-50/80 dark:bg-indigo-950/30"
                          : "hover:bg-gray-50 dark:hover:bg-gray-800/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                          {msg.fromName}
                        </p>
                        <span className="text-[10px] text-gray-400 shrink-0">
                          {new Date(msg.date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 truncate mt-0.5">
                        {msg.subject}
                      </p>
                      {msg.intro && (
                        <p className="text-[11px] text-gray-500 dark:text-gray-400 line-clamp-2 mt-1">
                          {msg.intro}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Right Detail Reader */}
            <div className="lg:col-span-8 p-5 flex flex-col">
              {isLoadingMessage ? (
                <div className="flex-1 flex items-center justify-center gap-2 text-sm text-gray-500">
                  <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
                  <span>{isAr ? "جاري تحميل محتوى الرسالة..." : "Loading message content..."}</span>
                </div>
              ) : !selectedMessage ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center text-gray-400 space-y-2">
                  <Mail className="w-10 h-10 opacity-40" />
                  <p className="text-xs">
                    {isAr
                      ? "اختر رسالة من القائمة لعرضها واستخراج رمز التحقق أو رابط التأكيد"
                      : "Select a message to read its content and extract OTPs or verification links"}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Subject & Delete */}
                  <div className="flex items-start justify-between gap-3 border-b border-gray-100 dark:border-gray-800 pb-3">
                    <div>
                      <h4 className="text-base font-bold text-gray-900 dark:text-white">
                        {selectedMessage.subject}
                      </h4>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5" dir="ltr">
                        From: {selectedMessage.fromAddress} • {new Date(selectedMessage.date).toLocaleString()}
                      </p>
                    </div>
                    {activeAccount.provider === "mailtm" && (
                      <button
                        type="button"
                        onClick={() => handleDeleteMessage(selectedMessage.id)}
                        className="p-2 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        title={isAr ? "حذف الرسالة" : "Delete message"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Extracted OTP Codes */}
                  {selectedMessage.otpCodes.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                        <KeyRound className="w-4 h-4" />
                        <span>
                          {isAr
                            ? "رموز التحقق المستخرجة من الرسالة:"
                            : "Extracted Verification Code(s):"}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedMessage.otpCodes.map((code) => (
                          <button
                            key={code}
                            type="button"
                            onClick={() => copyValue(code, `otp-${code}`)}
                            className="px-3.5 py-2 rounded-xl bg-white dark:bg-gray-900 border border-emerald-300 dark:border-emerald-700 font-mono text-base font-extrabold tracking-widest text-emerald-700 dark:text-emerald-300 flex items-center gap-2 shadow-sm hover:scale-[1.02] transition"
                          >
                            <span>{code}</span>
                            {copiedId === `otp-${code}` ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 opacity-70" />
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Extracted Magic / Verification Links */}
                  {selectedMessage.verificationLinks.length > 0 && (
                    <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-900 space-y-2">
                      <p className="text-xs font-bold text-indigo-800 dark:text-indigo-300">
                        {isAr ? "روابط التأكيد والتفعيل الموجودة:" : "Detected Verification & Action Links:"}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {selectedMessage.verificationLinks.map((url, idx) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition max-w-full"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate max-w-[260px]">
                              {idx === 0
                                ? isAr
                                  ? "فتح رابط التأكيد الرئيسي"
                                  : "Open Primary Verification Link"
                                : url}
                            </span>
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* HTML / Plain Text View Switcher */}
                  <div className="flex items-center gap-2">
                    {selectedMessage.html && (
                      <button
                        type="button"
                        onClick={() => setViewMode("html")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                          viewMode === "html"
                            ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                            : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                        }`}
                      >
                        <Code2 className="w-3.5 h-3.5" />
                        {isAr ? "العرض المنسق (HTML)" : "Formatted Email"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewMode("text")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                        viewMode === "text"
                          ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                          : "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                      }`}
                    >
                      <FileText className="w-3.5 h-3.5" />
                      {isAr ? "النص الصافي" : "Plain Text"}
                    </button>
                  </div>

                  {viewMode === "html" && selectedMessage.html ? (
                    <iframe
                      title={selectedMessage.subject}
                      sandbox=""
                      srcDoc={selectedMessage.html}
                      className="w-full min-h-[280px] rounded-xl border border-gray-200 dark:border-gray-800 bg-white"
                    />
                  ) : (
                    <pre className="whitespace-pre-wrap break-words text-xs font-sans leading-relaxed p-4 rounded-xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 max-h-[340px] overflow-y-auto">
                      {selectedMessage.text || "(Empty message body)"}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
