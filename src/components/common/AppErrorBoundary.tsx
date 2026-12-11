/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { AlertTriangle, RefreshCw, KeyRound } from "lucide-react";

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : String(error || "Unexpected application error")
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error("Workspace ErrorBoundary caught:", error, info);
  }

  private handleResetView = () => {
    this.setState({ hasError: false, errorMessage: "" });
  };

  private handleResetGroqKeyAndReload = () => {
    try {
      localStorage.removeItem("sm_active_groq_token");
      localStorage.removeItem("sm_active_groq_model");
      localStorage.removeItem("sm_active_ai_provider");
      localStorage.removeItem("sm_active_ai_token");
      localStorage.removeItem("sm_active_ai_base_url");
      localStorage.removeItem("sm_active_ai_model");
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6" dir="rtl">
        <div className="max-w-lg w-full bg-slate-900 border border-rose-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-rose-500/15 text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-white">
                حدث خطأ غير متوقع في واجهة الصفحة
              </h2>
              <p className="text-xs text-slate-400">
                تم منع اختفاء الموقع تلقائياً. بياناتك المحفوظة في أمان تام.
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <div
              dir="ltr"
              className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-rose-300 break-words max-h-32 overflow-y-auto"
            >
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleResetView}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>إعادة المحاولة</span>
            </button>

            <button
              type="button"
              onClick={this.handleResetGroqKeyAndReload}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>تصفير مفتاح Groq النشط وإعادة التحميل</span>
            </button>

            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
            >
              تحديث الصفحة
            </button>
          </div>
        </div>
      </div>
    );
  }
}
