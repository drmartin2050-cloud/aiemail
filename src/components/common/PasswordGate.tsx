/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { Lock, Eye, EyeOff, ShieldCheck, AlertCircle, KeyRound } from "lucide-react";

const DEFAULT_PASSWORD_HASH =
  "d79045d0e95daceb55ab506c02c913baefed31413bdec21057fe7b1edbaa05d3";

const CUSTOM_HASH_KEY = "sm_auth_custom_hash_v1";
const DISABLED_KEY = "sm_auth_disabled_v1";
const PERSIST_UNLOCK_KEY = "sm_auth_unlocked_persist_v1";
const SESSION_UNLOCK_KEY = "sm_auth_unlocked_session_v1";

// Pure-JS SHA-256 fallback for environments without crypto.subtle
const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

function rotr(x: number, n: number): number {
  return (x >>> n) | (x << (32 - n));
}

function sha256Fallback(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const withOneLen = bytes.length + 1;
  const rem = withOneLen % 64;
  const padZero = rem <= 56 ? 56 - rem : 64 + 56 - rem;
  const totalLen = withOneLen + padZero + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(bytes, 0);
  buf[bytes.length] = 0x80;

  const dv = new DataView(buf.buffer);
  const hiBits = Math.floor(bitLen / 0x100000000);
  const loBits = bitLen >>> 0;
  dv.setUint32(totalLen - 8, hiBits, false);
  dv.setUint32(totalLen - 4, loBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < totalLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = dv.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((v) => v.toString(16).padStart(8, "0"))
    .join("");
}

export async function sha256Hex(text: string): Promise<string> {
  try {
    if (typeof window !== "undefined" && window.crypto?.subtle) {
      const data = new TextEncoder().encode(text);
      const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    // Fallback below
  }
  return sha256Fallback(text);
}

export function getActivePasswordHash(): string {
  try {
    const custom = localStorage.getItem(CUSTOM_HASH_KEY);
    if (custom && /^[0-9a-f]{64}$/i.test(custom.trim())) {
      return custom.trim().toLowerCase();
    }
  } catch {
    // Ignore storage read failure
  }
  return DEFAULT_PASSWORD_HASH;
}

export async function verifyPasswordHash(plain: string): Promise<boolean> {
  const hash = await sha256Hex(plain);
  return hash.toLowerCase() === getActivePasswordHash().toLowerCase();
}

export async function setCustomPassword(plain: string): Promise<void> {
  const hash = await sha256Hex(plain);
  localStorage.setItem(CUSTOM_HASH_KEY, hash);
  localStorage.setItem(PERSIST_UNLOCK_KEY, hash);
  sessionStorage.setItem(SESSION_UNLOCK_KEY, hash);
}

export function resetDefaultPassword(): void {
  localStorage.removeItem(CUSTOM_HASH_KEY);
  localStorage.removeItem(PERSIST_UNLOCK_KEY);
  sessionStorage.removeItem(SESSION_UNLOCK_KEY);
}

export function isPasswordProtectionDisabled(): boolean {
  try {
    return localStorage.getItem(DISABLED_KEY) === "1";
  } catch {
    return false;
  }
}

export function setPasswordDisabled(disabled: boolean): void {
  if (disabled) {
    localStorage.setItem(DISABLED_KEY, "1");
  } else {
    localStorage.removeItem(DISABLED_KEY);
  }
}

export function lockWorkspaceSession(): void {
  try {
    localStorage.removeItem(PERSIST_UNLOCK_KEY);
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
  } catch {
    // Ignore
  }
}

function checkInitiallyUnlocked(): boolean {
  if (isPasswordProtectionDisabled()) return true;
  const expected = getActivePasswordHash();
  try {
    if (sessionStorage.getItem(SESSION_UNLOCK_KEY) === expected) return true;
    if (localStorage.getItem(PERSIST_UNLOCK_KEY) === expected) return true;
  } catch {
    // Ignore
  }
  return false;
}

interface PasswordGateProps {
  children: React.ReactNode;
  lockSignal?: number;
}

export function PasswordGate({ children, lockSignal = 0 }: PasswordGateProps) {
  const [unlocked, setUnlocked] = useState<boolean>(() => checkInitiallyUnlocked());
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (lockSignal > 0) {
      lockWorkspaceSession();
      setUnlocked(false);
      setPasswordInput("");
      setErrorMsg(null);
    }
  }, [lockSignal]);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput) {
      setErrorMsg("يرجى إدخال كلمة المرور للمتابعة.");
      return;
    }

    setChecking(true);
    setErrorMsg(null);
    try {
      const ok = await verifyPasswordHash(passwordInput);
      if (!ok) {
        setErrorMsg("كلمة المرور غير صحيحة. حاول مرة أخرى.");
        setChecking(false);
        return;
      }

      const activeHash = getActivePasswordHash();
      sessionStorage.setItem(SESSION_UNLOCK_KEY, activeHash);
      if (rememberDevice) {
        localStorage.setItem(PERSIST_UNLOCK_KEY, activeHash);
      } else {
        localStorage.removeItem(PERSIST_UNLOCK_KEY);
      }
      setPasswordInput("");
      setUnlocked(true);
    } catch {
      setErrorMsg("تعذر التحقق من كلمة المرور في هذا المتصفح.");
    } finally {
      setChecking(false);
    }
  };

  if (unlocked) {
    return <>{children}</>;
  }

  return (
    <div
      dir="rtl"
      id="password_security_gate"
      className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md bg-white/95 dark:bg-gray-900/95 backdrop-blur-xl border border-indigo-200/40 dark:border-gray-800 rounded-3xl shadow-2xl p-7 space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="h-14 w-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-lg shadow-indigo-600/30">
            <Lock className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-gray-900 dark:text-white font-sans">
              بوابة الحماية والأمان
            </h1>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 font-sans">
              أدخل كلمة المرور للوصول إلى مساحة العمل والمواقع والتوكينات وقاعدة البيانات
            </p>
          </div>
        </div>

        {errorMsg && (
          <div
            id="password_gate_error"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleUnlockSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="password_gate_input"
              className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5"
            >
              <KeyRound className="h-3.5 w-3.5 text-indigo-500" />
              <span>كلمة المرور</span>
            </label>
            <div className="relative">
              <input
                id="password_gate_input"
                type={showPassword ? "text" : "password"}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="••••••••••••"
                autoFocus
                autoComplete="current-password"
                dir="ltr"
                className="w-full px-4 py-3 pr-11 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-indigo-600 cursor-pointer p-1"
                title={showPassword ? "إخفاء" : "إظهار"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberDevice}
              onChange={(e) => setRememberDevice(e.target.checked)}
              className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>تذكر تسجيل الدخول على هذا الجهاز</span>
          </label>

          <button
            id="btn_unlock_workspace"
            type="submit"
            disabled={checking}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 cursor-pointer transition"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{checking ? "جاري التحقق..." : "دخول إلى البرنامج"}</span>
          </button>
        </form>

        <div className="text-center text-[11px] text-gray-400 dark:text-gray-500 border-t border-gray-100 dark:border-gray-800 pt-3">
          يمكنك تغيير كلمة المرور أو قفل الجلسة يدوياً من الإعدادات أو الشريط العلوي.
        </div>
      </div>
    </div>
  );
}
