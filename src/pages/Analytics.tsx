/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { Bookmark, EmailContact, CategoryType, PriorityType } from "../types";
import { useLanguage } from "../contexts/LanguageContext";
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, 
  ResponsiveContainer, PieChart, Pie, Cell 
} from "recharts";
import { BarChart3, TrendingUp, ShieldCheck, Mail, BookMarked, Eye } from "lucide-react";

interface AnalyticsProps {
  bookmarks: Bookmark[];
  emails: EmailContact[];
}

export function Analytics({ bookmarks, emails }: AnalyticsProps) {
  const { t, language } = useLanguage();

  // 1. Bookmarks by Category Calculation
  const categoryData = Object.values(CategoryType).map(cat => {
    const count = bookmarks.filter(b => b.category === cat).length;
    return {
      name: t(`categories.${cat}`),
      count
    };
  }).filter(item => item.count > 0);

  // 2. Email priority calculator
  const priorityData = Object.values(PriorityType).map(prio => {
    const prioStr = prio as string;
    const count = emails.filter(e => e.priority === prio).length;
    return {
      name: t(`priority${prioStr.charAt(0).toUpperCase() + prioStr.slice(1)}`),
      count
    };
  });

  // 3. Security Metrics
  const brokenLinks = bookmarks.filter(b => b.isBroken).length;
  const safeLinks = bookmarks.length - brokenLinks;
  const linkHealthData = [
    { name: language === "ar" ? "روابط سليمة" : "Healthy Links", value: safeLinks, color: "#10b981" },
    { name: language === "ar" ? "روابط تالفة" : "Broken/Dead Links", value: brokenLinks, color: "#f43f5e" }
  ].filter(x => x.value > 0);

  const disposableEmails = emails.filter(e => e.isDisposable).length;
  const verifiedEmails = emails.filter(e => e.verified).length;
  const otherEmails = emails.length - disposableEmails - verifiedEmails;

  const emailHealthData = [
    { name: language === "ar" ? "حسابات موثقة" : "Verified Contacts", value: verifiedEmails, color: "#10b981" },
    { name: language === "ar" ? "حسابات مؤقتة" : "Disposable Block", value: disposableEmails, color: "#f59e0b" },
    { name: language === "ar" ? "أخرى مجربة" : "Standard Inbox", value: Math.max(0, otherEmails), color: "#6366f1" }
  ].filter(x => x.value > 0);

  // 4. Touchpoints Leaderboard
  const leaderContacts = [...emails]
    .sort((a, b) => (b.communicationCount || 0) - (a.communicationCount || 0))
    .slice(0, 5);

  // Aesthetic colors
  const COLORS = ["#6366f1", "#10b981", "#3b82f6", "#ec4899", "#f59e0b", "#8b5cf6"];

  return (
    <div className="space-y-6" id="analytics_view_container">
      {/* Header section */}
      <div className="flex items-center gap-2 pb-2 border-b border-gray-100 dark:border-gray-800" id="analytics_head_block">
        <BarChart3 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
        <h2 className="font-sans font-bold text-lg text-gray-950 dark:text-white">{t("analytics")}</h2>
      </div>

      {/* Grid: Charts Block */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="analytics_charts_grid">
        
        {/* Category breakdown (Bookmarks) */}
        <div id="panel_chart_category" className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <h3 className="font-sans font-bold text-sm text-gray-950 dark:text-white mb-4 flex items-center gap-2">
            <BookMarked className="h-4.5 w-4.5 text-indigo-500" />
            توزيع الروابط والمواقع حسب التصنيف
          </h3>
          
          {categoryData.length === 0 ? (
            <p className="text-gray-400 italic text-xs text-center py-10 font-sans">لا توجد بيانات كافية للرسم</p>
          ) : (
            <div className="h-64" id="container_chart_category">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis dataKey="name" stroke="#9ca3af" fontSize={11} fontStyle="bold" />
                  <YAxis stroke="#9ca3af" fontSize={11} />
                  <Tooltip contentStyle={{ background: "#1f2937", border: "none", borderRadius: "8px", color: "#fff" }} />
                  <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]}>
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Priority Spread (Emails) */}
        <div id="panel_chart_priority" className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <h3 className="font-sans font-bold text-sm text-gray-950 dark:text-white mb-4 flex items-center gap-2">
            <Mail className="h-4.5 w-4.5 text-emerald-500" />
            مستوى أهمية وأولوية جهات الاتصال
          </h3>
          
          {emails.length === 0 ? (
            <p className="text-gray-400 italic text-xs text-center py-10 font-sans">لا توجد جهات اتصال محفوظة حالياً</p>
          ) : (
            <div className="h-64" id="container_chart_priority">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="count"
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  >
                    <Cell fill="#ef4444" />
                    <Cell fill="#f59e0b" />
                    <Cell fill="#9ca3af" />
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Security Health Analysis breakdown */}
        <div id="panel_chart_security_web" className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <h3 className="font-sans font-bold text-sm text-gray-950 dark:text-white mb-4 flex items-center gap-2">
            <ShieldCheck className="h-4.5 w-4.5 text-rose-500" />
            سلامة الروابط المحفوظة والمواقع
          </h3>
          
          {linkHealthData.length === 0 ? (
            <p className="text-gray-400 italic text-xs text-center py-10 font-sans">لا توجد مواقع لفحصها بعد</p>
          ) : (
            <div className="h-56" id="container_chart_security_urls">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={linkHealthData}
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    dataKey="value"
                    label
                  >
                    {linkHealthData.map((entry, idx) => (
                      <Cell key={`cell-web-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Email validity index */}
        <div id="panel_chart_email_validity" className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 rounded-2xl p-5 shadow-sm">
          <h3 className="font-sans font-bold text-sm text-gray-950 dark:text-white mb-4 flex items-center gap-2">
            <ShieldCheck className="h-4.5 w-4.5 text-emerald-500" />
            مؤشر صلاحية وموثوقية البريد المحفوظ
          </h3>
          
          {emailHealthData.length === 0 ? (
            <p className="text-gray-400 italic text-xs text-center py-10">لا توجد اتصالات حتى الآن لتقييمها</p>
          ) : (
            <div className="h-56" id="container_chart_security_contacts">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={emailHealthData}
                    cx="50%"
                    cy="50%"
                    outerRadius={70}
                    dataKey="value"
                    label
                  >
                    {emailHealthData.map((entry, idx) => (
                      <Cell key={`cell-email-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend verticalAlign="bottom" height={36} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

      </div>

      {/* Touchpoints Leaderboard */}
      <section id="panel_touchpoints_leaderboard" className="bg-white dark:bg-gray-900 border border-gray-150/40 dark:border-gray-800 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 mb-4 pb-2 border-b border-gray-100 dark:border-gray-800">
          <TrendingUp className="h-5 w-5" />
          <h3 className="font-sans font-bold text-base text-gray-950 dark:text-white">جدول تفاعلات جهات الاتصال الأكثر تواصلاً</h3>
        </div>

        <div className="space-y-3" id="leaderboard_list">
          {leaderContacts.length === 0 ? (
            <p className="text-gray-400 text-xs italic py-4 text-center font-sans">لا توجد اتصالات مسجلة</p>
          ) : (
            leaderContacts.map((c, index) => {
              const percentages = leaderContacts[0].communicationCount ? Math.round((c.communicationCount / leaderContacts[0].communicationCount) * 100) : 0;
              return (
                <div key={c.id} className="flex items-center gap-4 py-1" id={`leaderboard_item_${c.id}`}>
                  <span className="font-mono text-sm font-bold text-indigo-600 dark:text-indigo-400 w-5">#{index + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between text-xs font-semibold text-gray-800 dark:text-gray-200 mb-1">
                      <span className="truncate">{c.name || c.email}</span>
                      <span className="font-mono text-indigo-600 dark:text-indigo-400">{c.communicationCount || 0} تواصل</span>
                    </div>
                    {/* Visual bar width indicator */}
                    <div className="w-full bg-gray-100 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                      <div className="bg-indigo-600 h-full rounded-full transition-all duration-500" style={{ width: `${Math.max(12, percentages)}%` }} />
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
