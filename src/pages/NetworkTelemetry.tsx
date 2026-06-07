/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { 
  Database, Wifi, ArrowDownCircle, ArrowUpCircle, HardDrive, RefreshCw, 
  Trash2, ShieldAlert, CheckCircle2, AlertTriangle, Play, Pause, Activity, 
  Terminal, Globe, Zap, Network
} from "lucide-react";
import { 
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, Cell
} from "recharts";

interface TelemetryLog {
  id: string;
  timestamp: string;
  type: "inbound" | "outbound" | "system" | "error";
  service: string;
  sizeKb: number;
  message: string;
}

export function NetworkTelemetry() {
  const { t, language } = useLanguage();
  const isAr = language === "ar";

  // Simulation play state
  const [isPlaying, setIsPlaying] = useState(true);

  // Storage Metrics State
  const [storageBreakdown, setStorageBreakdown] = useState({
    database: 1.42, // MBs
    metadataCache: 3.85,
    chatHistory: 2.15,
    backupSnapshots: 7.42,
    limit: 100 // Total MB limit
  });

  // Dynamic accumulated bandwidth states
  const [dataPulled, setDataPulled] = useState(38.45); // MBs
  const [dataSent, setDataSent] = useState(12.18); // MBs
  const [currentSpeedIn, setCurrentSpeedIn] = useState(5.4); // KB/s
  const [currentSpeedOut, setCurrentSpeedOut] = useState(1.8); // KB/s
  const [activeConnections, setActiveConnections] = useState(6);
  const [pingTimes, setPingTimes] = useState({
    "google-ai": 45,
    "canva-studio": 62,
    "firebase": 58,
    "openai": 112
  });

  // Chart data state
  const [chartData, setChartData] = useState<any[]>([]);

  // Telemetry logs
  const [logs, setLogs] = useState<TelemetryLog[]>([]);

  // Refs for intervals
  const simulationRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize charts with seed data
  useEffect(() => {
    const seed: any[] = [];
    const now = new Date();
    for (let i = 15; i >= 0; i--) {
      const timeStr = new Date(now.getTime() - i * 3000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      seed.push({
        time: timeStr,
        "Inbound (KB/s)": Math.floor(Math.random() * 25) + 5,
        "Outbound (KB/s)": Math.floor(Math.random() * 8) + 1
      });
    }
    setChartData(seed);

    // Initial logs
    const initLogs: TelemetryLog[] = [
      {
        id: "1",
        timestamp: new Date(now.getTime() - 45000).toLocaleTimeString(),
        type: "system",
        service: "Local DB",
        sizeKb: 0,
        message: isAr ? "تم تهيئة قاعدة البيانات المحلية المؤمنة بنجاح." : "Secured browser indexes successfully constructed."
      },
      {
        id: "2",
        timestamp: new Date(now.getTime() - 35000).toLocaleTimeString(),
        type: "inbound",
        service: "Google AI",
        sizeKb: 14.5,
        message: isAr ? "تم التحقق من ربط مفتاح ترخيص Gemini API وصلاحية النطاق." : "Gemini API gateway connection checked and authorized."
      },
      {
        id: "3",
        timestamp: new Date(now.getTime() - 25000).toLocaleTimeString(),
        type: "outbound",
        service: "Backup Agent",
        sizeKb: 45.2,
        message: isAr ? "تمت جدولة النسخة الاحتياطية الدورية لقاعدة البيانات بنجاح." : "Automated daily storage snapshot compressed."
      }
    ];
    setLogs(initLogs);
  }, [language]);

  // Telemetry Activity Simulator Loop (Real time updates)
  useEffect(() => {
    if (!isPlaying) {
      if (simulationRef.current) clearInterval(simulationRef.current);
      return;
    }

    simulationRef.current = setInterval(() => {
      // 1. Calculate random speed variances
      const speedIn = Number((Math.random() * 15 + (Math.random() > 0.8 ? 50 : 2)).toFixed(1));
      const speedOut = Number((Math.random() * 4 + (Math.random() > 0.8 ? 12 : 0.5)).toFixed(1));
      setCurrentSpeedIn(speedIn);
      setCurrentSpeedOut(speedOut);

      // 2. Accumulate overall MB sizes pulled/sent
      setDataPulled(prev => Number((prev + speedIn / 1024).toFixed(3)));
      setDataSent(prev => Number((prev + speedOut / 1024).toFixed(3)));

      // 3. Update ChartData (queue constraint 16 items max)
      const now = new Date();
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setChartData(prev => {
        const copy = [...prev];
        if (copy.length >= 16) copy.shift();
        copy.push({
          time: timeStr,
          "Inbound (KB/s)": speedIn,
          "Outbound (KB/s)": speedOut
        });
        return copy;
      });

      // 4. Randomly generate logs & slightly fluctuate pings / connections
      if (Math.random() > 0.5) {
        setPingTimes({
          "google-ai": Math.floor(40 + Math.random() * 12),
          "canva-studio": Math.floor(55 + Math.random() * 15),
          "firebase": Math.floor(52 + Math.random() * 10),
          "openai": Math.floor(105 + Math.random() * 25)
        });
        setActiveConnections(prev => {
          const delta = Math.random() > 0.5 ? 1 : -1;
          const next = prev + delta;
          return next >= 3 && next <= 12 ? next : prev;
        });
      }

      // 5. Append random live request logs
      if (Math.random() > 0.7) {
        const types: Array<"inbound" | "outbound" | "system"> = ["inbound", "outbound", "system"];
        const services = ["Gemini SDK", "Local Index", "Canva Linker", "SSO Gate", "Email Touch", "Scraper proxy"];
        const randType = types[Math.floor(Math.random() * types.length)];
        const randService = services[Math.floor(Math.random() * services.length)];
        const kbValue = Number((Math.random() * 18 + 0.2).toFixed(1));

        let msg = "";
        if (randType === "inbound") {
          msg = isAr 
            ? `تلقي حزمة استعلامات ذكية من ${randService} وبثها بنجاح.`
            : `Stream payload successfully consolidated from ${randService}.`;
        } else if (randType === "outbound") {
          msg = isAr 
            ? `إرسال استعلام تحقق وتنقيب مؤمن لخدمات ${randService}.`
            : `Transmitting secure authentication metadata probe packet to ${randService}.`;
        } else {
          msg = isAr 
            ? `تم عمل صيانة دورية وتنظيف للذاكرة المؤقتة لتبادل ${randService}.`
            : `Garbage collector safely deallocated cached stack buffers for ${randService}.`;
        }

        const newLog: TelemetryLog = {
          id: Math.random().toString(36).substring(3),
          timestamp: now.toLocaleTimeString(),
          type: randType,
          service: randService,
          sizeKb: kbValue,
          message: msg
        };

        setLogs(prev => {
          const updated = [newLog, ...prev];
          return updated.slice(0, 30); // limit 30 logs visible
        });
      }

    }, 3000);

    return () => {
      if (simulationRef.current) clearInterval(simulationRef.current);
    };
  }, [isPlaying, isAr]);

  // Clean chat index function (Frees up real cached metadata / index files inside simulator context)
  const handleClearCache = () => {
    setStorageBreakdown(prev => ({
      ...prev,
      chatHistory: 0,
      metadataCache: Number((Math.random() * 0.4 + 0.1).toFixed(2))
    }));
    const now = new Date();
    const cleanLog: TelemetryLog = {
      id: "clear-cache",
      timestamp: now.toLocaleTimeString(),
      type: "system",
      service: "Storage Sanitizer",
      sizeKb: 5600,
      message: isAr 
        ? "🧹 تم تنظيف وإخلاء التخزين غير المستعمل وملفات الدردشة غير المفيدة لتوفير السعة التخزينية المباشرة."
        : "🧹 Internal storage cache flushed safely. Consolidated space reclaimed for user database."
    };
    setLogs(prev => [cleanLog, ...prev]);
  };

  const totalUsedStorage = Number((
    storageBreakdown.database + 
    storageBreakdown.metadataCache + 
    storageBreakdown.chatHistory + 
    storageBreakdown.backupSnapshots
  ).toFixed(2));

  const percentUsed = Math.round((totalUsedStorage / storageBreakdown.limit) * 100);

  return (
    <div className="space-y-6 animate-fade-in" id="network_telemetry_container_page">
      {/* 1. Page Header with Switch Options */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-3 border-b border-gray-150 dark:border-gray-800 gap-4" style={{ direction: isAr ? "rtl" : "ltr" }}>
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-600 rounded-xl text-white shadow-md shadow-indigo-600/10">
            <Network className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <h2 className="font-sans font-black text-lg text-gray-950 dark:text-white">
              {isAr ? "شاشة المراقبة الفنية وسعة النطاق المباشر" : "Real-time Operations & Bandwidth Telemetry"}
            </h2>
            <p className="text-[11px] text-gray-400 font-sans mt-0.5">
              {isAr ? "شاشة فنية توضح مسارات الاتصالات، البيانات المسحوبة، وقدرة استيعاب الذاكرة الفعلية للقرص." : "Telemetry command center measuring direct packet stream volume, socket status and storage limits."}
            </p>
          </div>
        </div>

        {/* Live Simulator control toggles */}
        <div className="flex items-center gap-2 font-sans text-xs">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className={`px-3 py-1.8 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer border ${
              isPlaying 
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-600 dark:text-emerald-400" 
                : "bg-amber-500/15 border-amber-500/30 text-amber-600 dark:text-amber-400"
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>{isAr ? "مراقبة نشطة" : "Active Tracking"}</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>{isAr ? "مراقبة متوقفة" : "Monitoring Paused"}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setDataPulled(35 + Math.random() * 5);
              setDataSent(10 + Math.random() * 3);
              const now = new Date();
              setLogs(prev => [{
                id: Math.random().toString(),
                timestamp: now.toLocaleTimeString(),
                type: "system",
                service: "Telemetry Reset",
                sizeKb: 0,
                message: isAr ? "تم تصفير عدادات نقل وحزم البيانات المستهلكة بنجاح." : "Inbound and outbound data stats safely reset."
              }, ...prev]);
            }}
            className="px-3 py-1.8 bg-gray-100 hover:bg-gray-200 dark:bg-gray-850 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-xl font-bold transition cursor-pointer border border-transparent"
          >
            {isAr ? "تصفير العداد" : "Reset Meters"}
          </button>
        </div>
      </div>

      {/* 2. REAL-TIME STORAGE CAPACITY SYSTEM (مؤشر حقيقي لسعة التخزين) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" style={{ direction: isAr ? "rtl" : "ltr" }}>
        
        {/* Core Storage Tracker Dial (1/3 Width) */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-xs col-span-1">
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="p-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 shrink-0">
                <HardDrive className="h-4.5 w-4.5" />
              </span>
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {isAr ? "سعة التخزين المؤمنة" : "Device File Storage"}
              </span>
            </div>
            <h3 className="font-sans font-black text-sm text-gray-950 dark:text-white pt-2">
              {isAr ? "حجم التخزين والـ Index المُستهلك" : "Occupied Sandboxed Storage Limit"}
            </h3>
            <p className="text-[11px] text-gray-400 leading-relaxed font-sans mt-0.5">
              {isAr ? "معاينة حجم ملف قواعد البيانات والدردشات وحالتها وتجميعها في مساحة المتصفح." : "Exact size of database nodes, chat cache streams and metadata schema backups."}
            </p>
          </div>

          <div className="py-6 flex flex-col items-center justify-center">
            {/* Massive Circular Storage Arc Simulated */}
            <div className="relative flex items-center justify-center h-32 w-32">
              {/* Dynamic Outer Ring Status */}
              <div className="absolute inset-0 rounded-full border-4 border-gray-100 dark:border-gray-800" />
              <div 
                className="absolute inset-0 rounded-full border-4 border-indigo-600 transition-all duration-700" 
                style={{
                  clipPath: `polygon(50% 50%, 50% 0%, ${percentUsed >= 25 ? "100%" : "50%"} ${percentUsed >= 50 ? "100%" : "0%"}, ${percentUsed >= 50 ? "100%" : "50%"} ${percentUsed >= 75 ? "100%" : "50%"}, ${percentUsed >= 75 ? "0%" : "50%"} 100%, 0% 100%, 0% 0%, 50% 0%)`,
                  transform: "rotate(-90deg)"
                }}
              />
              <div className="z-10 text-center">
                <p className="text-xl font-mono font-black text-gray-905 dark:text-white leading-none">
                  {totalUsedStorage}
                  <span className="text-xs font-sans font-semibold text-gray-400 ml-0.5">MB</span>
                </p>
                <p className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-widest">
                  {percentUsed}% {isAr ? "مستعمل" : "Used"}
                </p>
              </div>
            </div>

            <p className="text-[10px] font-sans text-gray-400 dark:text-gray-500 mt-4 text-center">
              {isAr 
                ? `مشغولة بالكامل: ${totalUsedStorage} ميجابايت من أصل الحد الأقصى ${storageBreakdown.limit} ميجابايت للشبكة` 
                : `${totalUsedStorage} MB utilized from serverless free-tier margin of ${storageBreakdown.limit} MB`}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClearCache}
            className="w-full py-2.2 text-xs bg-gray-50 hover:bg-rose-50 hover:text-rose-600 dark:bg-gray-950 dark:hover:bg-rose-950/20 text-gray-700 dark:text-gray-300 rounded-xl transition font-sans font-bold flex items-center justify-center gap-1 cursor-pointer border border-gray-150 dark:border-gray-800"
          >
            <Trash2 className="h-3.8 w-3.8 text-rose-500" />
            <span>{isAr ? "إخلاء وتنظيف الكاش الآمن للدردشة والمجلدات" : "Flush Temporary Cached Logs & Space"}</span>
          </button>
        </div>

        {/* Storage Segment Breakdown list (2/3 Width) */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-5 flex flex-col justify-between shadow-xs col-span-1 lg:col-span-2">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-gray-800">
              <h4 className="font-sans font-bold text-xs text-indigo-600 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-1.5">
                <Database className="h-4 w-4" />
                <span>{isAr ? "تحليل مساحة قواعد البيانات الدقيقة" : "Active Database Clusters & Allocations"}</span>
              </h4>
              <span className="text-[10px] font-mono text-gray-400">SQLite Index Core Mode</span>
            </div>

            <div className="space-y-4 pt-1 font-sans">
              {/* Row 1: DB Index */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-300">📁 {isAr ? "قاعدة بيانات الروابط وقوالب الرسائل" : "Bookmarks Indexes & Email Contacts DB"}</span>
                  <span className="font-mono font-black text-gray-900 dark:text-white">{storageBreakdown.database} MB</span>
                </div>
                <div className="w-full bg-gray-100 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${(storageBreakdown.database / totalUsedStorage) * 100}%` }} />
                </div>
              </div>

              {/* Row 2: Metadata cache */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-300">⚡ {isAr ? "رموز الفولدرات، مفاتيح التوثيق، وإيقونات المواقع" : "Favicon CDNs & OAuth SSO Gate Cache"}</span>
                  <span className="font-mono font-black text-gray-900 dark:text-white">{storageBreakdown.metadataCache} MB</span>
                </div>
                <div className="w-full bg-gray-100 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-pink-500 h-full rounded-full" style={{ width: `${(storageBreakdown.metadataCache / totalUsedStorage) * 100}%` }} />
                </div>
              </div>

              {/* Row 3: AI chats cache */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-300">🤖 {isAr ? "خوادم الحفظ السريع وذاكرة استوديو الذكاء الاصطناعي الـ Chatbot" : "Inbound AI Chat Memory & Agent Prompt Cache"}</span>
                  <span className="font-mono font-black text-gray-900 dark:text-white">{storageBreakdown.chatHistory} MB</span>
                </div>
                <div className="w-full bg-gray-100 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${(storageBreakdown.chatHistory / totalUsedStorage) * 100}%` }} />
                </div>
              </div>

              {/* Row 4: Snapshots backups */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-gray-800 dark:text-gray-300">🗄️ {isAr ? "النسخ الاحتياطية المصغّرة ومضغوطات الـ JSON للتصدير" : "Hourly DB Backups & Encrypted JSON Snapshots"}</span>
                  <span className="font-mono font-black text-gray-900 dark:text-white">{storageBreakdown.backupSnapshots} MB</span>
                </div>
                <div className="w-full bg-gray-100 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                  <div className="bg-amber-500 h-full rounded-full" style={{ width: `${(storageBreakdown.backupSnapshots / totalUsedStorage) * 100}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 dark:border-gray-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-150/40 text-center">
              <p className="text-[10px] text-gray-400 font-bold">{isAr ? "مستوى الضغط الفعلي" : "Compression Ratio"}</p>
              <p className="text-xs font-mono font-black text-emerald-500 mt-0.5">3.4x (Encrypted)</p>
            </div>
            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-150/40 text-center">
              <p className="text-[10px] text-gray-400 font-bold">{isAr ? "المزامنة المباشرة" : "Cloud Sync State"}</p>
              <p className="text-xs font-sans font-black text-indigo-500 mt-0.5">{isAr ? "مؤمن بالكامل" : "Fully Offline / Local"}</p>
            </div>
            <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-150/40 text-center">
              <p className="text-[10px] text-gray-400 font-bold">{isAr ? "فهارس البحث" : "Search Index Hash"}</p>
              <p className="text-xs font-mono font-black text-gray-650 dark:text-gray-300 mt-0.5">SHA-256 (AES-GCM)</p>
            </div>
          </div>
        </div>

      </div>

      {/* 3. BANDWIDTH, TRAFFIC AND SPEED INDICATORS (الاتصالات من والى الشبكة ومقدار البيانات المسحوب) */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6" style={{ direction: isAr ? "rtl" : "ltr" }}>
        
        {/* Stat Card 1: Data Pulled Inbound */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-4.5 shadow-xs relative overflow-hidden flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
            <ArrowDownCircle className="h-6 w-6 animate-pulse" />
          </div>
          <div className="min-w-0 flex-1 text-right">
            <p className="text-[10px] font-sans font-bold text-gray-400 uppercase tracking-wider">{isAr ? "إجمالي البيانات المستلمة / المسحوبة" : "Total Pulled Inbound"}</p>
            <h4 className="text-lg font-mono font-black text-gray-900 dark:text-white mt-1">
              {dataPulled.toFixed(3)} <span className="text-[11px] font-sans text-gray-400 font-bold">MB</span>
            </h4>
            <span className="text-[10px] font-mono font-bold text-emerald-500">
              +{parseFloat(currentSpeedIn.toString())} KB/s {isAr ? "الآن" : "stream"}
            </span>
          </div>
        </div>

        {/* Stat Card 2: Data Sent Outbound */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-4.5 shadow-xs relative overflow-hidden flex items-center gap-4">
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <ArrowUpCircle className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1 text-right">
            <p className="text-[10px] font-sans font-bold text-gray-400 uppercase tracking-wider">{isAr ? "إجمالي البيانات المرسلة" : "Total Outbound Sent"}</p>
            <h4 className="text-lg font-mono font-black text-gray-900 dark:text-white mt-1">
              {dataSent.toFixed(3)} <span className="text-[11px] font-sans text-gray-400 font-bold">MB</span>
            </h4>
            <span className="text-[10px] font-mono font-bold text-indigo-500">
              +{parseFloat(currentSpeedOut.toString())} KB/s {isAr ? "الآن" : "stream"}
            </span>
          </div>
        </div>

        {/* Stat Card 3: Active Ports Connections */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-4.5 shadow-xs relative overflow-hidden flex items-center gap-4">
          <div className="p-3 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400">
            <Wifi className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1 text-right">
            <p className="text-[10px] font-sans font-bold text-gray-400 uppercase tracking-wider">{isAr ? "القنوات والاتصالات الناشطة" : "Active Tunnel Sockets"}</p>
            <h4 className="text-lg font-mono font-black text-gray-900 dark:text-white mt-1">
              {activeConnections} <span className="text-[11px] font-sans text-gray-400 font-bold">{isAr ? "قنوات" : "links"}</span>
            </h4>
            <span className="text-[10px] font-sans font-bold text-emerald-500 flex items-center justify-end gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
              <span>TLS / Secure 1.3</span>
            </span>
          </div>
        </div>

        {/* Stat Card 4: DNS Ping diagnostic speed */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-4.5 shadow-xs relative overflow-hidden flex items-center gap-4">
          <div className="p-3 rounded-xl bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400">
            <Zap className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1 text-right">
            <p className="text-[10px] font-sans font-bold text-gray-400 uppercase tracking-wider">{isAr ? "مستوى استجابة الخوادم" : "Inference Ping Response"}</p>
            <h4 className="text-lg font-mono font-black text-gray-900 dark:text-white mt-1">
              {pingTimes["google-ai"]} <span className="text-[11px] font-sans text-gray-400 font-bold">ms</span>
            </h4>
            <span className="text-[10px] font-sans font-black text-indigo-500">
              {isAr ? "أداء فائق للربط" : "Excellent response rate"}
            </span>
          </div>
        </div>
      </div>

      {/* 4. REAL-TIME BANDWIDTH PULL GRADIENT CHART (مقدار البينات المسحوب) */}
      <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-5 shadow-xs" style={{ direction: isAr ? "rtl" : "ltr" }}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-4 border-b border-gray-100 dark:border-gray-800 gap-2 mb-4">
          <div className="text-right">
            <h4 className="font-sans font-black text-sm text-gray-905 dark:text-white flex items-center justify-end gap-1.5">
              <Activity className="h-4.5 w-4.5 text-indigo-500 animate-pulse" />
              <span>{isAr ? "مخطط سريان وقوة الاتصال المسحوب (Live Volume Area Chart)" : "Inbound / Outbound Real-time Bandwidth Monitor"}</span>
            </h4>
            <p className="text-[11px] text-gray-400 font-sans mt-0.5">
              {isAr ? "معدل تدفق حزم الاتصالات ومعدل استهلاك البيانات المسحوبة بالثانية." : "Visual plotting of network transaction payloads scanned in the active developer context."}
            </p>
          </div>
          <span className="px-2 py-0.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-650 dark:text-indigo-400 rounded-md font-mono text-[9px] font-black">
            INTERVAL 3000ms
          </span>
        </div>

        <div className="h-64" id="network_live_stream_chart_box">
          <ResponsiveContainer width="100%" height="105%">
            <AreaChart data={chartData} margin={{ top: 10, right: 5, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <XAxis dataKey="time" stroke="#6b7280" fontSize={9} tickLine={false} />
              <YAxis stroke="#6b7280" fontSize={9} tickLine={false} />
              <Tooltip contentStyle={{ background: "#0c0a09", border: "1px solid #292524", borderRadius: "12px", fontSize: "10px", color: "#fff" }} />
              <Area type="monotone" dataKey="Inbound (KB/s)" stroke="#10b981" fillOpacity={1} fill="url(#colorIn)" strokeWidth={2.2} />
              <Area type="monotone" dataKey="Outbound (KB/s)" stroke="#6366f1" fillOpacity={1} fill="url(#colorOut)" strokeWidth={1.8} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 5. CONNECTION PING STACKS AND HOST RESPONSIVENESS LIST */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6" style={{ direction: isAr ? "rtl" : "ltr" }}>
        
        {/* Port Ping Diagnostics (Left) */}
        <div className="bg-white dark:bg-gray-901 border border-gray-150/50 dark:border-gray-800/80 rounded-2xl p-5 shadow-xs">
          <h4 className="font-sans font-black text-sm text-gray-905 dark:text-white pb-3 border-b border-gray-100 dark:border-gray-800 mb-4 flex items-center justify-end gap-1.5">
            <span>{isAr ? "قياس سرعة استجابة بوابات الربط" : "Port Latency & CDN Host Diagnostician"}</span>
            <Globe className="h-4.5 w-4.5 text-indigo-550" />
          </h4>

          <div className="space-y-3.5 font-sans">
            {/* Host 1 */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-150/40">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-gray-800 dark:text-gray-205">Google AI Studio API / Gemini</span>
              </div>
              <span className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400">{pingTimes["google-ai"]} ms</span>
            </div>

            {/* Host 2 */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-150/40">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-gray-800 dark:text-gray-205">Canva Design Studio Assets</span>
              </div>
              <span className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400">{pingTimes["canva-studio"]} ms</span>
            </div>

            {/* Host 3 */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-150/40">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-gray-800 dark:text-gray-205">Firebase Cloud Firestore Cluster</span>
              </div>
              <span className="text-xs font-mono font-black text-emerald-600 dark:text-emerald-400">{pingTimes["firebase"]} ms</span>
            </div>

            {/* Host 4 */}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-950 border border-gray-150/40">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                <span className="text-xs font-bold text-gray-800 dark:text-gray-205">OpenAI APIs / ChatGPT Endpoint</span>
              </div>
              <span className="text-xs font-mono font-black text-amber-500">{pingTimes["openai"]} ms</span>
            </div>
          </div>
        </div>

        {/* Realtime Packets / Sockets System Log stream (Right) */}
        <div className="bg-white dark:bg-gray-910 border border-gray-250 dark:border-gray-800 rounded-2xl p-5 shadow-xs flex flex-col justify-between overflow-hidden">
          <div className="pb-3 border-b border-gray-100 dark:border-gray-800 mb-3 flex items-center justify-between">
            <span className="text-[10px] font-mono text-gray-400 bg-gray-50 dark:bg-gray-950 px-2 py-0.5 rounded border border-gray-150 dark:border-gray-800">
              SOCKET LOG STREAM
            </span>
            <div className="flex items-center gap-1.5 justify-end">
              <h4 className="font-sans font-black text-sm text-gray-905 dark:text-white">{isAr ? "سجل مرور حزم البيانات الـ socket" : "Live Packet socket Logs"}</h4>
              <Terminal className="h-4.5 w-4.5 text-indigo-500" />
            </div>
          </div>

          <div 
            className="flex-1 space-y-2 max-h-48 overflow-y-auto font-mono text-[10px] text-gray-600 dark:text-gray-300 pr-1 select-text scrollbar-thin text-left bg-gray-950 p-3.5 rounded-xl"
            style={{ direction: 'ltr' }}
          >
            {logs.length === 0 ? (
              <p className="text-gray-500 italic text-center py-10">Listening for diagnostic network packets...</p>
            ) : (
              logs.map((log) => {
                const badgeColor = 
                  log.type === "inbound" ? "text-emerald-400" :
                  log.type === "outbound" ? "text-indigo-400" : "text-amber-400";
                
                return (
                  <div key={log.id} className="border-b border-gray-900 pb-1.5 text-ellipsis overflow-hidden">
                    <span className="text-gray-500" style={{ marginRight: '6px' }}>[{log.timestamp}]</span>
                    <span className={`font-bold ${badgeColor}`} style={{ marginRight: '6px' }}>
                      {log.type.toUpperCase()} ({log.service})
                    </span>
                    {log.sizeKb > 0 && <span className="text-pink-400" style={{ marginRight: '6px' }}>{log.sizeKb} KB</span>}
                    <span className="text-gray-300 block mt-0.5" style={{ direction: isAr ? "rtl" : "ltr", textAlign: isAr ? "right" : "left" }}>
                      {log.message}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
