/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from "react";
import { ThemeProvider, useTheme } from "./contexts/ThemeContext";
import { LanguageProvider, useLanguage } from "./contexts/LanguageContext";
import { FirebaseProvider } from "./contexts/FirebaseContext";
import { useWorkspace } from "./hooks/useWorkspace";
import { Navbar } from "./components/common/Navbar";
import { TopNewsTicker } from "./components/common/TopNewsTicker";
import { Sidebar } from "./components/common/Sidebar";
import { SearchBar } from "./components/common/SearchBar";
import { AIChatbot } from "./components/common/AIChatbot";
import { AutomatedBackupPrompt } from "./components/common/AutomatedBackupPrompt";
import { AppErrorBoundary } from "./components/common/AppErrorBoundary";

// Modals
import { AddBookmarkModal } from "./components/bookmarks/AddBookmarkModal";
import { AddEmailModal } from "./components/emails/AddEmailModal";
import { SmartFixModal } from "./components/bookmarks/SmartFixModal";

// Views/Pages
import { Dashboard } from "./pages/Dashboard";
import { Analytics } from "./pages/Analytics";
import { Settings } from "./pages/Settings";
import { Trash } from "./pages/Trash";
import { PromptsManager } from "./components/prompts/PromptsManager";
import { NetworkTelemetry } from "./pages/NetworkTelemetry";
import { EmailsManagerPage } from "./pages/EmailsManagerPage";
import { DeploymentAndLanding } from "./pages/DeploymentAndLanding";
import { RegisterBookmarkPage } from "./pages/RegisterBookmarkPage";
import { TokensVaultPage } from "./pages/TokensVaultPage";
import { DataHubPage } from "./pages/DataHubPage";
import { N8nWorkflowsPage } from "./pages/N8nWorkflowsPage";
import { AppearanceStudioPage } from "./pages/AppearanceStudioPage";
import { fireN8nEvent } from "./services/n8n";

// Cards
import { BookmarkCard } from "./components/bookmarks/BookmarkCard";
import { EmailCard } from "./components/emails/EmailCard";

import { Bookmark, EmailContact, CategoryType } from "./types";
import { Plus, FolderPlus, TagIcon, Sparkles, Filter, X, Trash2, AlertTriangle } from "lucide-react";

function WorkspaceApp() {
  const { language, t, dir } = useLanguage();
  const { theme } = useTheme();
  
  // Workspace Data & Operations Hook
  const {
    bookmarks,
    emails,
    folders,
    tags,
    prompts,
    tokens,
    trashBookmarks,
    trashEmails,
    loading,
    refreshAll,
    saveBookmark,
    deleteBookmark,
    deleteBrokenBookmarks,
    auditAllSavedWebsites,
    scanAndDeleteBrokenBookmarks,
    importBookmarksHTML,
    saveEmail,
    deleteEmail,
    registerEmailTouchPoint,
    registerBookmarkVisit,
    saveFolder,
    deleteFolder,
    saveTag,
    deleteTag,
    savePrompt,
    deletePrompt,
    saveToken,
    deleteToken,
    restoreBookmark,
    restoreEmail,
    purgeBookmarkPermanently,
    purgeEmailPermanently,
    clearTrashBin,
    mergeDuplicates
  } = useWorkspace();

  // Active View Panel Layout
  const [activeSection, setActiveSection] = useState<string>("dashboard");

  // Dynamic self-syncing active SSO email state
  const [activeSsoEmail, setActiveSsoEmail] = useState("");
  useEffect(() => {
    const syncSsoEmail = () => {
      const email = localStorage.getItem("sm_sso_active_email") || localStorage.getItem("sm_sso_email") || "";
      setActiveSsoEmail(email);
    };
    syncSsoEmail();
    window.addEventListener("focus", syncSsoEmail);
    return () => window.removeEventListener("focus", syncSsoEmail);
  }, [activeSection]);

  // Filtering Hierarchies States
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [smartFilter, setSmartFilter] = useState<string | null>(null);

  // Search Results States
  const [searchedBookmarkIds, setSearchedBookmarkIds] = useState<string[] | null>(null);
  const [searchedEmailIds, setSearchedEmailIds] = useState<string[] | null>(null);
  const [activeSearchQuery, setActiveSearchQuery] = useState<string | null>(null);

  // Modal Open States
  const [bModalOpen, setBModalOpen] = useState(false);
  const [eModalOpen, setEModalOpen] = useState(false);
  const [fModalOpen, setFModalOpen] = useState(false);
  const [tModalOpen, setTModalOpen] = useState(false);
  const [fixingBookmark, setFixingBookmark] = useState<Bookmark | null>(null);

  // inline addition form states
  const [newFolderName, setNewFolderName] = useState("");
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#6366f1");

  // Editing payloads
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | undefined>(undefined);
  const [editingContact, setEditingContact] = useState<EmailContact | undefined>(undefined);
  const [confirmBulkDeleteBroken, setConfirmBulkDeleteBroken] = useState(false);
  const [bulkDeletingBroken, setBulkDeletingBroken] = useState(false);
  const [auditingBookmarks, setAuditingBookmarks] = useState(false);
  const [bookmarksStatusNotice, setBookmarksStatusNotice] = useState<string | null>(null);

  // KEYBOARD ACCESSIBILITY LISTENERS
  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      // Ctrl + D -> Add Bookmark
      if (e.ctrlKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        handleAddBookmarkClick();
      }
      // Ctrl + Shift + E -> Add Contact email
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        handleAddEmailClick();
      }
      // Ctrl + F -> Focus search input
      if (e.ctrlKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        const sInput = document.getElementById("universal_search_input");
        if (sInput) sInput.focus();
      }
    };

    window.addEventListener("keydown", handleGlobalShortcuts);
    return () => window.removeEventListener("keydown", handleGlobalShortcuts);
  }, []);

  // Filter calculations
  const filteredBookmarks = bookmarks.filter((b) => {
    // 1. Keyword searches
    if (searchedBookmarkIds !== null && !searchedBookmarkIds.includes(b.id)) {
      return false;
    }
    // 2. Active folder filter
    if (selectedFolderId !== null && b.folderId !== selectedFolderId) {
      return false;
    }
    // 3. Category Filter
    if (selectedCategory !== null && b.category !== selectedCategory) {
      return false;
    }
    // 4. Tag Filter
    if (selectedTag !== null && !b.tags.includes(selectedTag)) {
      return false;
    }
    // 5. Smart Filters
    if (smartFilter === "favorites" && !b.favorite) {
      return false;
    }
    if (smartFilter === "broken" && !b.isBroken) {
      return false;
    }
    if (smartFilter === "disposable") {
      return false; // Bookmarks don't have disposable checks
    }
    return true;
  });

  const filteredEmails = emails.filter((em) => {
    // 1. Keyword search list
    if (searchedEmailIds !== null && !searchedEmailIds.includes(em.id)) {
      return false;
    }
    // 2. Active Folder filter matches Category for contacts
    if (selectedFolderId !== null && em.folderId !== selectedFolderId) {
      return false;
    }
    // 3. Category
    if (selectedCategory !== null && em.category !== selectedCategory) {
      return false;
    }
    // 4. Tag
    if (selectedTag !== null && !em.tags.includes(selectedTag)) {
      return false;
    }
    // 5. Smart Filters
    if (smartFilter === "favorites" && !em.favorite) {
      return false;
    }
    if (smartFilter === "disposable" && !em.isDisposable) {
      return false;
    }
    if (smartFilter === "broken") {
      return false; // Emails don't have broken link checkers
    }
    return true;
  });

  // Action Click Bindings
  const handleAddBookmarkClick = () => {
    setEditingBookmark(undefined);
    setBModalOpen(true);
  };

  const handleEditBookmarkClick = (b: Bookmark) => {
    setEditingBookmark(b);
    setBModalOpen(true);
  };

  const handleAddEmailClick = () => {
    setEditingContact(undefined);
    setEModalOpen(true);
  };

  const handleEditEmailClick = (c: EmailContact) => {
    setEditingContact(c);
    setEModalOpen(true);
  };

  const handleUserSaveBookmark = async (b: any) => {
    const isNew = !b?.id;
    const saved = await saveBookmark(b);
    if (isNew) {
      fireN8nEvent("bookmark.created", saved || b).catch(() => {});
    }
    return saved;
  };

  const handleUserSaveEmail = async (e: any) => {
    const isNew = !e?.id;
    const saved = await saveEmail(e);
    if (isNew) {
      fireN8nEvent("email.created", saved || e).catch(() => {});
    }
    return saved;
  };

  const handleToggleBookmarkFork = async (b: Bookmark) => {
    await saveBookmark({
      ...b,
      favorite: !b.favorite
    });
  };

  const handleApplySmartFix = async (id: string, fixedUrl: string) => {
    const targetB = bookmarks.find((b) => b.id === id);
    if (targetB) {
      await saveBookmark({
        ...targetB,
        url: fixedUrl,
        isBroken: false
      });
    }
  };

  const handleToggleEmailFork = async (c: EmailContact) => {
    await saveEmail({
      ...c,
      favorite: !c.favorite
    });
  };

  const handleMoveToFolder = async (itemId: string, itemType: "bookmark" | "email", folderId: string | null) => {
    try {
      if (itemType === "bookmark") {
        const item = bookmarks.find(b => b.id === itemId);
        if (item) {
          await saveBookmark({
            ...item,
            folderId: folderId || undefined
          });
        }
      } else {
        const item = emails.find(e => e.id === itemId);
        if (item) {
          await saveEmail({
            ...item,
            folderId: folderId || undefined
          });
        }
      }
    } catch (err) {
      console.error("Failed to move item to folder:", err);
    }
  };

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await saveFolder({
      name: newFolderName.trim(),
      parentId: null,
      type: "all"
    });
    setNewFolderName("");
    setFModalOpen(false);
  };

  const handleCreateTagSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    await saveTag({
      name: newTagName.trim(),
      color: newTagColor
    });
    setNewTagName("");
    setTModalOpen(false);
  };

  // Import-export proxy hooks synced to active workspace (LocalDB + Firestore when signed in)
  const invokeJsonImport = async (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText);
      const hasValidArrays = Array.isArray(parsed.bookmarks) && Array.isArray(parsed.emails);
      if (!hasValidArrays) return false;

      if (Array.isArray(parsed.folders)) {
        for (const f of parsed.folders) {
          if (f && f.name) await saveFolder({ id: f.id, name: f.name, parentId: f.parentId ?? null, type: f.type || "all" });
        }
      }
      if (Array.isArray(parsed.tags)) {
        for (const tg of parsed.tags) {
          if (tg && tg.name) await saveTag({ id: tg.id, name: tg.name, color: tg.color || "#6366f1" });
        }
      }
      for (const b of parsed.bookmarks) {
        if (b && b.url) await saveBookmark(b);
      }
      for (const em of parsed.emails) {
        if (em && em.email) await saveEmail(em);
      }
      if (Array.isArray(parsed.prompts)) {
        for (const pr of parsed.prompts) {
          if (pr && pr.promptText) await savePrompt(pr);
        }
      }
      if (Array.isArray(parsed.tokens)) {
        for (const tk of parsed.tokens) {
          if (tk && tk.name && tk.tokenValue) await saveToken(tk);
        }
      }
      await refreshAll();
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const handleClearSearchesToggle = () => {
    setSearchedBookmarkIds(null);
    setSearchedEmailIds(null);
    setActiveSearchQuery(null);
  };

  const handleSearchResults = useCallback((bIds: string[] | null, eIds: string[] | null, q: string) => {
    setSearchedBookmarkIds((prev) => {
      if (prev === bIds) return prev;
      if (prev && bIds && prev.length === bIds.length && prev.every((v, i) => v === bIds[i])) return prev;
      return bIds;
    });
    setSearchedEmailIds((prev) => {
      if (prev === eIds) return prev;
      if (prev && eIds && prev.length === eIds.length && prev.every((v, i) => v === eIds[i])) return prev;
      return eIds;
    });
    setActiveSearchQuery((prev) => (prev === q ? prev : (q || null)));
  }, []);

  const brokenLinksStats = bookmarks.filter(b => b.isBroken).length;
  const disposableEmailStats = emails.filter(e => e.isDisposable).length;

  const handleBulkDeleteBrokenFromApp = async (permanent: boolean = false) => {
    setBulkDeletingBroken(true);
    try {
      const deletedCount = await deleteBrokenBookmarks(undefined, permanent);
      setConfirmBulkDeleteBroken(false);
      setBookmarksStatusNotice(
        deletedCount > 0
          ? (language === "ar"
              ? `تم حذف ${deletedCount} روابط مكسورة بنجاح.`
              : `Deleted ${deletedCount} broken links.`)
          : (language === "ar"
              ? "لا توجد روابط مكسورة لحذفها."
              : "No broken links to delete.")
      );
      if (smartFilter === "broken") {
        setSmartFilter(null);
      }
    } catch (err: any) {
      setBookmarksStatusNotice(err?.message || (language === "ar" ? "فشل حذف الروابط المكسورة." : "Failed to delete broken links."));
    } finally {
      setBulkDeletingBroken(false);
    }
  };

  const handleAuditFromBookmarksPage = async () => {
    setAuditingBookmarks(true);
    setBookmarksStatusNotice(null);
    try {
      const deadCount = await auditAllSavedWebsites();
      setBookmarksStatusNotice(
        deadCount > 0
          ? (language === "ar"
              ? `تم فحص الروابط: تم رصد ${deadCount} رابط مكسور. يمكنك حذفها الآن بضغطة زر.`
              : `Audit complete: Found ${deadCount} broken links ready to delete.`)
          : (language === "ar"
              ? "تم فحص جميع الروابط: كل الروابط سليمة ولا توجد روابط مكسورة."
              : "Audit complete: All bookmarks are reachable.")
      );
    } catch (err: any) {
      setBookmarksStatusNotice(err?.message || (language === "ar" ? "تعذر إتمام فحص الروابط." : "Failed to audit URLs."));
    } finally {
      setAuditingBookmarks(false);
    }
  };

  return (
    <div dir={dir} className="min-h-screen bg-gray-50/50 dark:bg-gray-950 text-gray-800 dark:text-gray-100 flex flex-col" id="app_workspace_base">
      
      {/* Top World News & Eissa Aly Facebook Ticker */}
      <TopNewsTicker />

      {/* Navbar segment */}
      <Navbar bookmarksCount={bookmarks.length} emailsCount={emails.length} />

      {/* Main horizontally aligned board */}
      <div className="flex-1 flex overflow-hidden relative" id="app_main_flexbox">
        
        {/* Sidebar controller */}
        <Sidebar
          activeSection={activeSection}
          setActiveSection={setActiveSection}
          folders={folders}
          tags={tags}
          onAddFolder={() => setFModalOpen(true)}
          onAddTag={() => setTModalOpen(true)}
          selectedFolderId={selectedFolderId}
          setSelectedFolderId={setSelectedFolderId}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          selectedTag={selectedTag}
          setSelectedTag={setSelectedTag}
          smartFilter={smartFilter}
          setSmartFilter={setSmartFilter}
          brokenCount={brokenLinksStats}
          disposableCount={disposableEmailStats}
          onMoveToFolder={handleMoveToFolder}
        />

        {/* Core Content board */}
        <main className="flex-1 overflow-y-auto px-6 py-6 space-y-6" id="app_content_scroller">
          
          {/* Universal Search Bar */}
          <SearchBar
            bookmarks={bookmarks}
            emails={emails}
            onSearchResults={handleSearchResults}
          />

          {/* Active filter / Search results alert indicator banner */}
          {(activeSearchQuery || selectedCategory || selectedTag || selectedFolderId || smartFilter) && (
            <div className="bg-indigo-50/35 dark:bg-indigo-950/20 border border-indigo-100/50 dark:border-indigo-950/80 p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-2.5" id="active_filters_banner">
              <div className="flex items-center gap-2.5 text-xs text-indigo-800 dark:text-indigo-400 font-sans font-semibold">
                <Filter className="h-4 w-4 text-indigo-500 shrink-0" />
                <span>
                  {activeSearchQuery ? `${t("searchHelper")} "${activeSearchQuery}"` : ""}
                  {!activeSearchQuery && selectedCategory ? `${t("category")}: ${t(`categories.${selectedCategory}`)}` : ""}
                  {!activeSearchQuery && selectedTag ? `${t("tags")}: ${selectedTag}` : ""}
                  {!activeSearchQuery && selectedFolderId ? `${t("folders")}: ${folders.find(x => x.id === selectedFolderId)?.name}` : ""}
                  {!activeSearchQuery && smartFilter ? `${t("stats.recentActivity")}: ${t(smartFilter === "favorites" ? "favorites" : smartFilter === "broken" ? "brokenLinks" : "disposableEmails")}` : ""}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {smartFilter === "broken" && brokenLinksStats > 0 && !confirmBulkDeleteBroken && (
                  <button
                    id="btn_banner_delete_all_broken"
                    type="button"
                    onClick={() => setConfirmBulkDeleteBroken(true)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {language === "ar" ? `حذف كل المكسورة (${brokenLinksStats})` : `Delete All Broken (${brokenLinksStats})`}
                    </span>
                  </button>
                )}
                {smartFilter === "broken" && brokenLinksStats > 0 && confirmBulkDeleteBroken && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={bulkDeletingBroken}
                      onClick={() => handleBulkDeleteBrokenFromApp(false)}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {language === "ar" ? "نقل للمهملات" : "Trash"}
                    </button>
                    <button
                      type="button"
                      disabled={bulkDeletingBroken}
                      onClick={() => handleBulkDeleteBrokenFromApp(true)}
                      className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {language === "ar" ? "حذف نهائي" : "Permanent"}
                    </button>
                    <button
                      type="button"
                      disabled={bulkDeletingBroken}
                      onClick={() => setConfirmBulkDeleteBroken(false)}
                      className="px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 text-[11px] font-semibold cursor-pointer"
                    >
                      {language === "ar" ? "إلغاء" : "Cancel"}
                    </button>
                  </div>
                )}
                <button
                  id="btn_clear_active_search_filters"
                  onClick={() => {
                    handleClearSearchesToggle();
                    setSelectedFolderId(null);
                    setSelectedCategory(null);
                    setSelectedTag(null);
                    setSmartFilter(null);
                    setConfirmBulkDeleteBroken(false);
                  }}
                  className="text-xs text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 cursor-pointer font-sans"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>مسح الفلاتر</span>
                </button>
              </div>
            </div>
          )}

          {/* Page Routing */}
          <section id="app_view_router_viewport">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-24 space-y-3" id="app_loader_view">
                <div className="h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-sans text-gray-500 dark:text-gray-400">Loading your secure workspace...</p>
              </div>
            ) : (
              <>
                {/* 1. Dashboard Page */}
                {activeSection === "dashboard" && (
                  <Dashboard
                    bookmarks={filteredBookmarks}
                    emails={filteredEmails}
                    folders={folders}
                    tags={tags}
                    onAddBookmark={handleAddBookmarkClick}
                    onAddEmail={handleAddEmailClick}
                    setActiveSection={setActiveSection}
                    onEditBookmark={handleEditBookmarkClick}
                    onDeleteBookmark={deleteBookmark}
                    onToggleBookmarkFavorite={handleToggleBookmarkFork}
                    onEditEmail={handleEditEmailClick}
                    onDeleteEmail={deleteEmail}
                    onToggleEmailFavorite={handleToggleEmailFork}
                    onRecordEmailTouch={registerEmailTouchPoint}
                    onRecordBookmarkVisit={registerBookmarkVisit}
                    auditAllSavedWebsites={auditAllSavedWebsites}
                    mergeDuplicates={mergeDuplicates}
                    onMoveToFolder={handleMoveToFolder}
                    onSmartFix={(b) => setFixingBookmark(b)}
                    onAddPresetBookmark={async (b) => handleUserSaveBookmark({ ...b, userId: "default-user" })}
                    onDeleteBrokenBookmarks={deleteBrokenBookmarks}
                    onShowBrokenLinks={() => {
                      setSmartFilter("broken");
                      setActiveSection("bookmarks");
                    }}
                  />
                )}

                {/* 2. Bookmarks listing */}
                {activeSection === "bookmarks" && (
                  <div className="space-y-4" id="view_bookmarks_page">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-100 dark:border-gray-800" id="bookmarks_page_header">
                      <h2 className="font-sans font-bold text-lg text-gray-950 dark:text-white flex items-center gap-2">
                        {t("bookmarks")}
                        <span className="text-xs font-mono font-medium bg-indigo-50 dark:bg-indigo-950 px-2.5 py-0.5 rounded-full text-indigo-600">
                          {filteredBookmarks.length}
                        </span>
                      </h2>
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          id="btn_bookmarks_audit_urls"
                          type="button"
                          disabled={auditingBookmarks}
                          onClick={handleAuditFromBookmarksPage}
                          className="px-3.5 py-2 border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/70 text-amber-800 dark:text-amber-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                        >
                          <AlertTriangle className={`h-3.5 w-3.5 ${auditingBookmarks ? "animate-spin" : ""}`} />
                          <span>{language === "ar" ? (auditingBookmarks ? "جاري الفحص..." : "فحص الروابط") : (auditingBookmarks ? "Scanning..." : "Scan Broken Links")}</span>
                        </button>

                        {brokenLinksStats > 0 && !confirmBulkDeleteBroken && (
                          <button
                            id="btn_bookmarks_delete_all_broken"
                            type="button"
                            onClick={() => setConfirmBulkDeleteBroken(true)}
                            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-sm"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>{language === "ar" ? `حذف التالفة (${brokenLinksStats})` : `Delete Broken (${brokenLinksStats})`}</span>
                          </button>
                        )}

                        {brokenLinksStats > 0 && confirmBulkDeleteBroken && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              disabled={bulkDeletingBroken}
                              onClick={() => handleBulkDeleteBrokenFromApp(false)}
                              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                            >
                              {language === "ar" ? "نقل للمهملات" : "Move to Trash"}
                            </button>
                            <button
                              type="button"
                              disabled={bulkDeletingBroken}
                              onClick={() => handleBulkDeleteBrokenFromApp(true)}
                              className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                            >
                              {language === "ar" ? "حذف نهائي" : "Delete Forever"}
                            </button>
                            <button
                              type="button"
                              disabled={bulkDeletingBroken}
                              onClick={() => setConfirmBulkDeleteBroken(false)}
                              className="px-2.5 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              {language === "ar" ? "إلغاء" : "Cancel"}
                            </button>
                          </div>
                        )}

                        <button
                          id="btn_add_bookmark_trigger"
                          onClick={handleAddBookmarkClick}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-600/10 transition"
                        >
                          <Plus className="h-4 w-4" />
                          <span>{t("addBookmark")}</span>
                        </button>
                      </div>
                    </div>

                    {bookmarksStatusNotice && (
                      <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-900/50 text-xs font-semibold text-indigo-800 dark:text-indigo-300 flex items-center justify-between">
                        <span>{bookmarksStatusNotice}</span>
                        <button
                          type="button"
                          onClick={() => setBookmarksStatusNotice(null)}
                          className="text-indigo-500 hover:text-indigo-700 cursor-pointer px-1"
                        >
                          ✕
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5" id="bookmarks_cards_grid">
                      {filteredBookmarks.length === 0 ? (
                        <div className="col-span-full py-16 text-center bg-white dark:bg-gray-900 border border-gray-150/40 rounded-2xl" id="empty_list_bookmark">
                          <p className="text-xs text-gray-400 italic">لا تتوفر روابط مطابقة للفلاتر النشطة</p>
                        </div>
                      ) : (
                        filteredBookmarks.map((book) => (
                          <BookmarkCard
                            key={book.id}
                            bookmark={book}
                            onEdit={handleEditBookmarkClick}
                            onDelete={deleteBookmark}
                            onToggleFavorite={handleToggleBookmarkFork}
                            folders={folders}
                            onMoveToFolder={handleMoveToFolder}
                            onSmartFix={(b) => setFixingBookmark(b)}
                            onVisit={registerBookmarkVisit}
                          />
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* 3. Emails listing */}
                {activeSection === "emails" && (
                  <EmailsManagerPage
                    emails={filteredEmails}
                    folders={folders}
                    onAddEmail={handleAddEmailClick}
                    onEditEmail={handleEditEmailClick}
                    onDeleteEmail={deleteEmail}
                    onToggleEmailFavorite={handleToggleEmailFork}
                    onRecordEmailTouch={registerEmailTouchPoint}
                    onMoveToFolder={handleMoveToFolder}
                    onMergeDuplicates={mergeDuplicates}
                  />
                )}

                {/* 4. Prompts Board */}
                {activeSection === "prompts" && (
                  <PromptsManager
                    prompts={prompts}
                    onSavePrompt={savePrompt}
                    onDeletePrompt={deletePrompt}
                    activeEmail={activeSsoEmail}
                  />
                )}

                {/* 4. Analytics Board */}
                {activeSection === "analytics" && (
                  <Analytics
                    bookmarks={bookmarks}
                    emails={emails}
                  />
                )}

                {/* 5. Settings Board */}
                {activeSection === "settings" && (
                  <Settings
                    bookmarks={bookmarks}
                    emails={emails}
                    folders={folders}
                    tags={tags}
                    prompts={prompts}
                    tokens={tokens}
                    onImportBookmarksHTML={importBookmarksHTML}
                    onImportJSON={invokeJsonImport}
                    onRefresh={refreshAll}
                  />
                )}

                {/* 6. Recycle Trash bin */}
                {activeSection === "trash" && (
                  <Trash
                    trashBookmarks={trashBookmarks}
                    trashEmails={trashEmails}
                    onRestoreBookmark={restoreBookmark}
                    onRestoreEmail={restoreEmail}
                    onPurgeBookmark={purgeBookmarkPermanently}
                    onPurgeEmail={purgeEmailPermanently}
                    onClearTrash={clearTrashBin}
                  />
                )}

                {/* 7. Network and Storage Telemetry */}
                {activeSection === "network" && (
                  <NetworkTelemetry />
                )}

                {/* 8. Deployment Platforms Guides & Complete SaaS Product Landing */}
                {activeSection === "deployment" && (
                  <DeploymentAndLanding
                    bookmarks={bookmarks}
                    onSaveBookmark={saveBookmark}
                    onDeleteBookmark={deleteBookmark}
                    onToggleBookmarkFavorite={handleToggleBookmarkFork}
                  />
                )}

                {/* 9. Dedicated Bookmarks Link Registration Page */}
                {activeSection === "register_bookmark" && (
                  <RegisterBookmarkPage
                    folders={folders}
                    onSaveBookmark={handleUserSaveBookmark}
                    onNavigateToSection={setActiveSection}
                  />
                )}

                {/* 10. API Tokens & Keys Registry Vault */}
                {activeSection === "tokens" && (
                  <TokensVaultPage
                    tokens={tokens}
                    onSaveToken={saveToken}
                    onDeleteToken={deleteToken}
                  />
                )}

                {/* 11. Database, Supabase Sync, Multi-Format Export & Google Drive Hub */}
                {activeSection === "data_hub" && (
                  <DataHubPage
                    bookmarks={bookmarks}
                    emails={emails}
                    folders={folders}
                    tags={tags}
                    prompts={prompts}
                    tokens={tokens}
                    onSaveBookmark={saveBookmark}
                    onDeleteBookmark={deleteBookmark}
                    onSaveEmail={saveEmail}
                    onDeleteEmail={deleteEmail}
                    onSaveFolder={saveFolder}
                    onDeleteFolder={deleteFolder}
                    onSaveTag={saveTag}
                    onDeleteTag={deleteTag}
                    onSavePrompt={savePrompt}
                    onDeletePrompt={deletePrompt}
                    onSaveToken={saveToken}
                    onDeleteToken={deleteToken}
                    onRefresh={refreshAll}
                  />
                )}
                {/* 12. n8n Workflows Automation Hub */}
                {activeSection === "n8n" && (
                  <N8nWorkflowsPage
                    bookmarks={bookmarks}
                    emails={emails}
                    onSaveBookmark={saveBookmark}
                    onSaveEmail={saveEmail}
                    onRefresh={refreshAll}
                  />
                )}
                {/* 13. Appearance & Eye-Comfort Color Studio */}
                {activeSection === "appearance" && <AppearanceStudioPage />}
              </>
            )}
          </section>

        </main>
      </div>

      {/* Non-blocking Eye-Comfort Warmth & Glare Overlay */}
      <div id="sm_eye_comfort_overlay" aria-hidden="true" />

      {/* Floating conversational drawer launcher */}
      <AIChatbot
        bookmarks={bookmarks}
        emails={emails}
        refreshAll={refreshAll}
        mergeDuplicates={mergeDuplicates}
        onSaveBookmark={handleUserSaveBookmark}
        onSaveEmail={handleUserSaveEmail}
        onSaveToken={saveToken}
        onScanAndDeleteBroken={scanAndDeleteBrokenBookmarks}
        auditAllSavedWebsites={auditAllSavedWebsites}
      />

      {/* 24 Hours Automated database backup prompt router */}
      <AutomatedBackupPrompt
        bookmarks={bookmarks}
        emails={emails}
        folders={folders}
        tags={tags}
        prompts={prompts}
        tokens={tokens}
        trashBookmarks={trashBookmarks}
        trashEmails={trashEmails}
      />

      {/* MODAL 1: Add/Edit Bookmark popup */}
      <AddBookmarkModal
        isOpen={bModalOpen}
        onClose={() => setBModalOpen(false)}
        onSave={handleUserSaveBookmark}
        editingBookmark={editingBookmark}
        folders={folders}
      />

      {/* MODAL 2: Add/Edit Email Contact popup */}
      <AddEmailModal
        isOpen={eModalOpen}
        onClose={() => setEModalOpen(false)}
        onSave={handleUserSaveEmail}
        editingContact={editingContact}
        folders={folders}
      />

      {/* INLINE POPUP MODAL 3: New Folder creation */}
      {fModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" id="add_folder_popup_backdrop">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-sm rounded-2xl shadow-3xl p-6" id="add_folder_popup">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-sans font-bold text-gray-905 dark:text-white text-sm flex items-center gap-1.5 text-gray-950">
                <FolderPlus className="h-4.5 w-4.5 text-indigo-500" />
                {t("addFolder")}
              </h3>
              <button
                id="btn_folder_popup_close"
                onClick={() => setFModalOpen(false)}
                className="text-gray-400 hover:text-gray-650"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateFolderSubmit} className="space-y-4" id="folder_popup_form">
              <input
                id="input_folder_popup_name"
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="اسم المجلد الجديد دقيق"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right"
                autoFocus
              />
              <div className="flex justify-end gap-2.5 pt-1" id="folder_popup_actions">
                <button
                  id="btn_folder_popup_cancel"
                  type="button"
                  onClick={() => setFModalOpen(false)}
                  className="px-3.5 py-1.5 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 text-xs font-semibold rounded-lg hover:bg-gray-50"
                >
                  {t("cancel")}
                </button>
                <button
                  id="btn_folder_popup_submit"
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm"
                >
                  {t("save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INLINE POPUP MODAL 4: New Tag creation */}
      {tModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in" id="add_tag_popup_backdrop">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-sm rounded-2xl shadow-3xl p-6" id="add_tag_popup">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-sans font-bold text-gray-905 dark:text-white text-sm flex items-center gap-1.5 text-gray-950">
                <TagIcon className="h-4.5 w-4.5 text-indigo-550" />
                {t("addTag")}
              </h3>
              <button
                id="btn_tag_popup_close"
                onClick={() => setTModalOpen(false)}
                className="text-gray-400 hover:text-gray-650"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateTagSubmit} className="space-y-4" id="tag_popup_form">
              <input
                id="input_tag_popup_name"
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="اسم الوسم"
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-850/30 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right"
                autoFocus
              />
              <div className="space-y-1.5" id="tag_color_picker_grid">
                <label className="text-[10px] uppercase font-bold text-gray-400 block tracking-widest">تحديد اللون</label>
                <div className="flex gap-2.5 justify-center">
                  {[
                    { hex: "#6366f1", name: "indigo" },
                    { hex: "#10b981", name: "emerald" },
                    { hex: "#f43f5e", name: "rose" },
                    { hex: "#f59e0b", name: "amber" },
                    { hex: "#a855f7", name: "purple" }
                  ].map((col) => (
                    <button
                      key={col.hex}
                      id={`btn_tag_color_${col.name}`}
                      type="button"
                      onClick={() => setNewTagColor(col.hex)}
                      style={{ backgroundColor: col.hex }}
                      className={`h-6.5 w-6.5 rounded-full border-2 transition cursor-pointer ${newTagColor === col.hex ? "border-gray-900 dark:border-white scale-110" : "border-transparent"}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-1" id="tag_popup_actions">
                <button
                  id="btn_tag_popup_cancel"
                  type="button"
                  onClick={() => setTModalOpen(false)}
                  className="px-3.5 py-1.5 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 text-xs font-semibold rounded-lg hover:bg-gray-50"
                >
                  {t("cancel")}
                </button>
                <button
                  id="btn_tag_popup_submit"
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm"
                >
                  {t("save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INTELLIGENT BROKEN LINKS SMART REPAIR MODAL */}
      <SmartFixModal
        isOpen={fixingBookmark !== null}
        bookmark={fixingBookmark}
        onClose={() => setFixingBookmark(null)}
        onApplyFix={handleApplySmartFix}
        onDelete={async (id, permanent) => {
          await deleteBookmark(id, permanent);
          setFixingBookmark(null);
        }}
      />

    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <FirebaseProvider>
        <ThemeProvider>
          <LanguageProvider>
            <WorkspaceApp />
          </LanguageProvider>
        </ThemeProvider>
      </FirebaseProvider>
    </AppErrorBoundary>
  );
}
