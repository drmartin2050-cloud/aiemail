/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from "react";
import { ThemeProvider } from "./contexts/ThemeContext";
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
import { PasswordGate } from "./components/common/PasswordGate";
import { RegistrationsTabs, REGISTRATION_SECTION_IDS } from "./components/common/RegistrationsTabs";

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
import { SupabaseExplorerPage } from "./pages/SupabaseExplorerPage";
import { CodeAndPromptsStudioPage } from "./pages/CodeAndPromptsStudioPage";
import { fireN8nEvent } from "./services/n8n";

// Cards
import { BookmarkCard } from "./components/bookmarks/BookmarkCard";

import { Bookmark, EmailContact, CategoryType } from "./types";
import { Plus, FolderPlus, Tag as TagIcon, Filter, X, Trash2, AlertTriangle, FolderOpen } from "lucide-react";

function WorkspaceApp({ onLockApp }: { onLockApp: () => void }) {
  const { language, t, dir } = useLanguage();
  const isAr = language === "ar";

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
    effectiveUserId,
    supabaseState,
    refreshSupabaseStatus,
    pushAllToSupabase,
    pullAllFromSupabase,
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

  // Active View Panel Layout (Original Sidebar + Main interface preserved)
  const [activeSection, setActiveSection] = useState<string>("dashboard");

  // Sub-tab exclusively inside the Bookmarks list view
  const [bookmarkSubTab, setBookmarkSubTab] = useState<
    "all" | "favorites" | "broken" | CategoryType
  >("all");

  // Dynamic self-syncing active SSO email state
  const [activeSsoEmail, setActiveSsoEmail] = useState("");
  useEffect(() => {
    const syncSsoEmail = () => {
      const email =
        localStorage.getItem("sm_sso_active_email") || localStorage.getItem("sm_sso_email") || "";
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

  // Inline addition form states
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderType, setNewFolderType] = useState<"bookmark" | "email" | "all">("bookmark");
  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#6366f1");

  // Editing payloads
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | undefined>(undefined);
  const [editingContact, setEditingContact] = useState<EmailContact | undefined>(undefined);
  const [confirmBulkDeleteBroken, setConfirmBulkDeleteBroken] = useState(false);
  const [bulkDeletingBroken, setBulkDeletingBroken] = useState(false);
  const [auditingBookmarks, setAuditingBookmarks] = useState(false);
  const [bookmarksStatusNotice, setBookmarksStatusNotice] = useState<string | null>(null);

  useEffect(() => {
    const handleGlobalShortcuts = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        handleAddBookmarkClick();
      }
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "e") {
        e.preventDefault();
        handleAddEmailClick();
      }
      if (e.ctrlKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        const sInput = document.getElementById("universal_search_input");
        if (sInput) sInput.focus();
      }
    };

    window.addEventListener("keydown", handleGlobalShortcuts);
    return () => window.removeEventListener("keydown", handleGlobalShortcuts);
  }, []);

  // Strict folder lookup for folder-type isolation
  const selectedFolderObj = selectedFolderId
    ? folders.find((f) => f.id === selectedFolderId) || null
    : null;

  // Strict filter calculations
  const filteredBookmarks = bookmarks.filter((b) => {
    if (searchedBookmarkIds !== null && !searchedBookmarkIds.includes(b.id)) {
      return false;
    }
    if (selectedFolderId !== null) {
      // An email-only folder never matches bookmarks; empty folders strictly yield 0
      if (selectedFolderObj?.type === "email") return false;
      if (b.folderId !== selectedFolderId) return false;
    }
    if (selectedCategory !== null && b.category !== selectedCategory) {
      return false;
    }
    if (selectedTag !== null && !b.tags.includes(selectedTag)) {
      return false;
    }
    if (smartFilter === "favorites" && !b.favorite) {
      return false;
    }
    if (smartFilter === "broken" && !b.isBroken) {
      return false;
    }
    if (smartFilter === "disposable") {
      return false;
    }
    return true;
  });

  // Scoped sub-tab filtering inside Bookmarks list view
  const tabFilteredBookmarks = filteredBookmarks.filter((b) => {
    if (bookmarkSubTab === "all") return true;
    if (bookmarkSubTab === "favorites") return b.favorite;
    if (bookmarkSubTab === "broken") return Boolean(b.isBroken);
    return b.category === bookmarkSubTab;
  });

  const filteredEmails = emails.filter((em) => {
    if (searchedEmailIds !== null && !searchedEmailIds.includes(em.id)) {
      return false;
    }
    if (selectedFolderId !== null) {
      // A bookmark-only folder never matches emails; empty folders strictly yield 0
      if (selectedFolderObj?.type === "bookmark") return false;
      if (em.folderId !== selectedFolderId) return false;
    }
    if (selectedCategory !== null && em.category !== selectedCategory) {
      return false;
    }
    if (selectedTag !== null && !em.tags.includes(selectedTag)) {
      return false;
    }
    if (smartFilter === "favorites" && !em.favorite) {
      return false;
    }
    if (smartFilter === "disposable" && !em.isDisposable) {
      return false;
    }
    if (smartFilter === "broken") {
      return false;
    }
    return true;
  });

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

  const handleMoveToFolder = async (
    itemId: string,
    itemType: "bookmark" | "email",
    folderId: string | null
  ) => {
    try {
      if (itemType === "bookmark") {
        const item = bookmarks.find((b) => b.id === itemId);
        if (item) {
          await saveBookmark({
            ...item,
            folderId: folderId || undefined
          });
        }
      } else {
        const item = emails.find((e) => e.id === itemId);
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
      type: newFolderType
    });
    setNewFolderName("");
    setNewFolderType("bookmark");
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

  const invokeJsonImport = async (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText);
      const hasValidArrays = Array.isArray(parsed.bookmarks) && Array.isArray(parsed.emails);
      if (!hasValidArrays) return false;

      if (Array.isArray(parsed.folders)) {
        for (const f of parsed.folders) {
          if (f && f.name) {
            await saveFolder({ id: f.id, name: f.name, parentId: f.parentId ?? null, type: f.type || "all" });
          }
        }
      }
      if (Array.isArray(parsed.tags)) {
        for (const tg of parsed.tags) {
          if (tg && tg.name) {
            await saveTag({ id: tg.id, name: tg.name, color: tg.color || "#6366f1" });
          }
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

  const handleSearchResults = useCallback(
    (bIds: string[] | null, eIds: string[] | null, q: string) => {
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
      setActiveSearchQuery((prev) => (prev === q ? prev : q || null));
    },
    []
  );

  const handleDeleteFolderAndClearFilter = async (folderId: string) => {
    if (selectedFolderId === folderId) {
      setSelectedFolderId(null);
    }
    await deleteFolder(folderId);
  };

  const handleDeleteTagAndClearFilter = async (tagId: string) => {
    const target = tags.find((tg) => tg.id === tagId);
    if (target && selectedTag === target.name) {
      setSelectedTag(null);
    }
    await deleteTag(tagId);
  };

  const brokenLinksStats = bookmarks.filter((b) => b.isBroken).length;
  const disposableEmailStats = emails.filter((e) => e.isDisposable).length;

  const handleBulkDeleteBrokenFromApp = async (permanent: boolean = false) => {
    setBulkDeletingBroken(true);
    try {
      const deletedCount = await deleteBrokenBookmarks(undefined, permanent);
      setConfirmBulkDeleteBroken(false);
      setBookmarksStatusNotice(
        deletedCount > 0
          ? isAr
            ? `تم حذف ${deletedCount} روابط مكسورة بنجاح.`
            : `Deleted ${deletedCount} broken links.`
          : isAr
          ? "لا توجد روابط مكسورة لحذفها."
          : "No broken links to delete."
      );
      if (smartFilter === "broken") {
        setSmartFilter(null);
      }
    } catch (err: any) {
      setBookmarksStatusNotice(
        err?.message || (isAr ? "فشل حذف الروابط المكسورة." : "Failed to delete broken links.")
      );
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
          ? isAr
            ? `تم فحص الروابط: تم رصد ${deadCount} رابط مكسور. يمكنك حذفها الآن بضغطة زر.`
            : `Audit complete: Found ${deadCount} broken links ready to delete.`
          : isAr
          ? "تم فحص جميع الروابط: كل الروابط سليمة ولا توجد روابط مكسورة."
          : "Audit complete: All bookmarks are reachable."
      );
    } catch (err: any) {
      setBookmarksStatusNotice(err?.message || (isAr ? "تعذر إتمام فحص الروابط." : "Failed to audit URLs."));
    } finally {
      setAuditingBookmarks(false);
    }
  };

  return (
    <div
      dir={dir}
      className="min-h-screen bg-gray-50/50 dark:bg-gray-950 text-gray-800 dark:text-gray-100 flex flex-col"
      id="app_workspace_base"
    >
      {/* Top World News & Eissa Aly Facebook Ticker */}
      <TopNewsTicker />

      {/* Navbar segment */}
      <Navbar
        bookmarksCount={bookmarks.length}
        emailsCount={emails.length}
        supabaseConnected={supabaseState.connected}
        onOpenSupabaseExplorer={() => setActiveSection("supabase_explorer")}
        onLockApp={onLockApp}
      />

      {/* Main horizontally aligned board (Original Sidebar + Main Interface Preserved) */}
      <div className="flex-1 flex overflow-hidden relative" id="app_main_flexbox">
        <Sidebar
          activeSection={activeSection}
          setActiveSection={setActiveSection}
          folders={folders}
          tags={tags}
          bookmarks={bookmarks}
          emails={emails}
          onAddFolder={() => setFModalOpen(true)}
          onDeleteFolder={handleDeleteFolderAndClearFilter}
          onAddTag={() => setTModalOpen(true)}
          onDeleteTag={handleDeleteTagAndClearFilter}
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
          supabaseState={supabaseState}
          onMoveToFolder={handleMoveToFolder}
        />

        {/* Core Content board */}
        <main className="flex-1 overflow-y-auto px-6 py-6 space-y-6" id="app_content_scroller">
          {/* Universal Search Bar */}
          <SearchBar bookmarks={bookmarks} emails={emails} onSearchResults={handleSearchResults} />

          {/* Scoped Registrations & Links Tabs: Rendered ONLY inside website links & registration views */}
          {REGISTRATION_SECTION_IDS.has(activeSection) && (
            <RegistrationsTabs
              activeSection={activeSection}
              onSelectSection={(sec) => {
                setActiveSection(sec);
                setSelectedFolderId(null);
              }}
              bookmarksCount={bookmarks.length}
              emailsCount={emails.length}
              tokensCount={tokens.length}
              promptsCount={prompts.length}
            />
          )}

          {/* Active filter / Search results alert indicator banner */}
          {(activeSearchQuery || selectedCategory || selectedTag || selectedFolderId || smartFilter) && (
            <div
              className="bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200/70 dark:border-indigo-900 p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-2.5"
              id="active_filters_banner"
            >
              <div className="flex items-center gap-2.5 text-xs text-indigo-800 dark:text-indigo-300 font-sans font-semibold">
                <Filter className="h-4 w-4 text-indigo-500 shrink-0" />
                <span>
                  {activeSearchQuery ? `${t("searchHelper")} "${activeSearchQuery}"` : ""}
                  {!activeSearchQuery && selectedCategory
                    ? `${t("category")}: ${t(`categories.${selectedCategory}`)}`
                    : ""}
                  {!activeSearchQuery && selectedTag ? `${t("tags")}: ${selectedTag}` : ""}
                  {!activeSearchQuery && selectedFolderObj
                    ? `${t("folders")}: ${selectedFolderObj.name} (${
                        selectedFolderObj.type === "bookmark"
                          ? isAr
                            ? "مجلد مواقع"
                            : "Websites"
                          : selectedFolderObj.type === "email"
                          ? isAr
                            ? "مجلد إيميلات"
                            : "Emails"
                          : isAr
                          ? "مشترك"
                          : "All"
                      })`
                    : ""}
                  {!activeSearchQuery && smartFilter
                    ? `${t("stats.recentActivity")}: ${t(
                        smartFilter === "favorites"
                          ? "favorites"
                          : smartFilter === "broken"
                          ? "brokenLinks"
                          : "disposableEmails"
                      )}`
                    : ""}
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
                      {isAr
                        ? `حذف كل المكسورة (${brokenLinksStats})`
                        : `Delete All Broken (${brokenLinksStats})`}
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
                      {isAr ? "نقل للمهملات" : "Trash"}
                    </button>
                    <button
                      type="button"
                      disabled={bulkDeletingBroken}
                      onClick={() => handleBulkDeleteBrokenFromApp(true)}
                      className="px-2.5 py-1 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer"
                    >
                      {isAr ? "حذف نهائي" : "Permanent"}
                    </button>
                    <button
                      type="button"
                      disabled={bulkDeletingBroken}
                      onClick={() => setConfirmBulkDeleteBroken(false)}
                      className="px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-700 text-[11px] font-semibold cursor-pointer"
                    >
                      {isAr ? "إلغاء" : "Cancel"}
                    </button>
                  </div>
                )}
                <button
                  id="btn_clear_active_search_filters"
                  type="button"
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
                  <span>{isAr ? "مسح الفلاتر" : "Clear Filters"}</span>
                </button>
              </div>
            </div>
          )}

          {/* Page Routing */}
          <section id="app_view_router_viewport">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-24 space-y-3" id="app_loader_view">
                <div className="h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-sans text-gray-500 dark:text-gray-400">
                  Loading your secure workspace...
                </p>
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
                    onAddPresetBookmark={async (b) =>
                      handleUserSaveBookmark({ ...b, userId: effectiveUserId })
                    }
                    onDeleteBrokenBookmarks={deleteBrokenBookmarks}
                    onShowBrokenLinks={() => {
                      setSmartFilter("broken");
                      setActiveSection("bookmarks");
                    }}
                  />
                )}

                {/* 2. Bookmarks listing with category/status sub-tabs */}
                {activeSection === "bookmarks" && (
                  <div className="space-y-4" id="view_bookmarks_page">
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-200 dark:border-gray-800"
                      id="bookmarks_page_header"
                    >
                      <h2 className="font-sans font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
                        {selectedFolderObj
                          ? `${t("bookmarks")} — ${selectedFolderObj.name}`
                          : t("bookmarks")}
                        <span className="text-xs font-mono font-medium bg-indigo-50 dark:bg-indigo-950 px-2.5 py-0.5 rounded-full text-indigo-600">
                          {tabFilteredBookmarks.length}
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
                          <span>
                            {isAr
                              ? auditingBookmarks
                                ? "جاري الفحص..."
                                : "فحص الروابط"
                              : auditingBookmarks
                              ? "Scanning..."
                              : "Scan Broken Links"}
                          </span>
                        </button>

                        {brokenLinksStats > 0 && !confirmBulkDeleteBroken && (
                          <button
                            id="btn_bookmarks_delete_all_broken"
                            type="button"
                            onClick={() => setConfirmBulkDeleteBroken(true)}
                            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition shadow-sm"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>
                              {isAr ? `حذف التالفة (${brokenLinksStats})` : `Delete Broken (${brokenLinksStats})`}
                            </span>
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
                              {isAr ? "نقل للمهملات" : "Move to Trash"}
                            </button>
                            <button
                              type="button"
                              disabled={bulkDeletingBroken}
                              onClick={() => handleBulkDeleteBrokenFromApp(true)}
                              className="px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                            >
                              {isAr ? "حذف نهائي" : "Delete Forever"}
                            </button>
                            <button
                              type="button"
                              disabled={bulkDeletingBroken}
                              onClick={() => setConfirmBulkDeleteBroken(false)}
                              className="px-2.5 py-1.5 border border-gray-200 dark:border-gray-700 rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              {isAr ? "إلغاء" : "Cancel"}
                            </button>
                          </div>
                        )}

                        <button
                          id="btn_add_bookmark_trigger"
                          type="button"
                          onClick={handleAddBookmarkClick}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-md shadow-indigo-600/10 transition"
                        >
                          <Plus className="h-4 w-4" />
                          <span>{t("addBookmark")}</span>
                        </button>
                      </div>
                    </div>

                    {/* Scoped Category & Status Sub-Tabs for Bookmarks */}
                    <div className="flex flex-wrap items-center gap-1.5" id="bookmarks_category_subtabs">
                      {[
                        { id: "all", label: isAr ? "الكل" : "All" },
                        { id: "favorites", label: isAr ? "المفضلة ⭐" : "Favorites ⭐" },
                        { id: CategoryType.WORK, label: t(`categories.${CategoryType.WORK}`) },
                        { id: CategoryType.TECH, label: t(`categories.${CategoryType.TECH}`) },
                        { id: CategoryType.STUDY, label: t(`categories.${CategoryType.STUDY}`) },
                        { id: CategoryType.ENTERTAINMENT, label: t(`categories.${CategoryType.ENTERTAINMENT}`) },
                        { id: CategoryType.OTHER, label: t(`categories.${CategoryType.OTHER}`) },
                        { id: "broken", label: isAr ? `التالفة (${brokenLinksStats})` : `Broken (${brokenLinksStats})` }
                      ].map((tab) => {
                        const active = bookmarkSubTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setBookmarkSubTab(tab.id as any)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              active
                                ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                : "bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800"
                            }`}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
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
                      {tabFilteredBookmarks.length === 0 ? (
                        <div
                          className="col-span-full py-16 text-center bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl space-y-2"
                          id="empty_list_bookmark"
                        >
                          <FolderOpen className="h-8 w-8 text-gray-300 mx-auto" />
                          <p className="text-sm font-bold text-gray-700 dark:text-gray-300">
                            {selectedFolderObj
                              ? isAr
                                ? `المجلد «${selectedFolderObj.name}» فارغ حالياً (0 مواقع)`
                                : `Folder "${selectedFolderObj.name}" is currently empty (0 websites)`
                              : isAr
                              ? "لا تتوفر روابط مطابقة في هذا التبويب حالياً"
                              : "No websites match this tab or filter"}
                          </p>
                          <button
                            type="button"
                            onClick={handleAddBookmarkClick}
                            className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>{isAr ? "تسجيل موقع جديد" : "Add Website"}</span>
                          </button>
                        </div>
                      ) : (
                        tabFilteredBookmarks.map((book) => (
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
                    activeFolderName={selectedFolderObj?.name}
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

                {/* 5. Analytics Board */}
                {activeSection === "analytics" && <Analytics bookmarks={bookmarks} emails={emails} />}

                {/* 6. Settings Board */}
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
                    onLockApp={onLockApp}
                  />
                )}

                {/* 7. Recycle Trash bin */}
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

                {/* 8. Network and Storage Telemetry */}
                {activeSection === "network" && <NetworkTelemetry />}

                {/* 9. Deployment Platforms Guides */}
                {activeSection === "deployment" && (
                  <DeploymentAndLanding
                    bookmarks={bookmarks}
                    onSaveBookmark={saveBookmark}
                    onDeleteBookmark={deleteBookmark}
                    onToggleBookmarkFavorite={handleToggleBookmarkFork}
                  />
                )}

                {/* 10. Dedicated Bookmarks Link Registration Page (with internal tabs) */}
                {activeSection === "register_bookmark" && (
                  <RegisterBookmarkPage
                    folders={folders}
                    onSaveBookmark={handleUserSaveBookmark}
                    onNavigateToSection={setActiveSection}
                  />
                )}

                {/* 11. API Tokens & Keys Registry Vault */}
                {activeSection === "tokens" && (
                  <TokensVaultPage
                    tokens={tokens}
                    onSaveToken={saveToken}
                    onDeleteToken={deleteToken}
                  />
                )}

                {/* 12. Dedicated Live Supabase Explorer */}
                {activeSection === "supabase_explorer" && (
                  <SupabaseExplorerPage
                    effectiveUserId={effectiveUserId}
                    tokens={tokens}
                    bookmarks={bookmarks}
                    emails={emails}
                    folders={folders}
                    tags={tags}
                    prompts={prompts}
                    supabaseState={supabaseState}
                    onRefreshStatus={refreshSupabaseStatus}
                    onPushAll={pushAllToSupabase}
                    onPullAll={pullAllFromSupabase}
                    onSaveToken={saveToken}
                    onNavigateToSection={setActiveSection}
                  />
                )}

                {/* 13. Data Hub (Backup/Export/Google Drive/Sync) */}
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

                {/* 14. Program Source Code, Prompts Editor & ZIP Download Studio */}
                {activeSection === "code_studio" && (
                  <CodeAndPromptsStudioPage
                    prompts={prompts}
                    onNavigateToPromptsBank={() => setActiveSection("prompts")}
                  />
                )}

                {/* 15. n8n Workflows Automation Hub */}
                {activeSection === "n8n" && (
                  <N8nWorkflowsPage
                    bookmarks={bookmarks}
                    emails={emails}
                    onSaveBookmark={saveBookmark}
                    onSaveEmail={saveEmail}
                    onRefresh={refreshAll}
                  />
                )}

                {/* 16. Appearance & Eye-Comfort Color Studio */}
                {activeSection === "appearance" && <AppearanceStudioPage />}
              </>
            )}
          </section>
        </main>
      </div>

      {/* Non-blocking Eye-Comfort Warmth & Glare Overlay */}
      <div id="sm_eye_comfort_overlay" aria-hidden="true" />

      {/* Full-Capability Floating AI Assistant */}
      <AIChatbot
        bookmarks={bookmarks}
        emails={emails}
        folders={folders}
        tags={tags}
        prompts={prompts}
        tokens={tokens}
        refreshAll={refreshAll}
        mergeDuplicates={mergeDuplicates}
        onSaveBookmark={handleUserSaveBookmark}
        onDeleteBookmark={deleteBookmark}
        onSaveEmail={handleUserSaveEmail}
        onDeleteEmail={deleteEmail}
        onSaveFolder={saveFolder}
        onSaveTag={saveTag}
        onSavePrompt={savePrompt}
        onSaveToken={saveToken}
        onMoveToFolder={handleMoveToFolder}
        onSearchApply={(bIds, eIds, query, navigateTo) => {
          setSearchedBookmarkIds(bIds);
          setSearchedEmailIds(eIds);
          setActiveSearchQuery(query || null);
          if (navigateTo) {
            setActiveSection(navigateTo);
          } else if (bIds && bIds.length > 0 && (!eIds || eIds.length === 0)) {
            setActiveSection("bookmarks");
          } else if (eIds && eIds.length > 0 && (!bIds || bIds.length === 0)) {
            setActiveSection("emails");
          }
        }}
        onNavigate={(sec) => setActiveSection(sec)}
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

      {/* INLINE POPUP MODAL 3: New Folder creation with explicit classification type */}
      {fModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          id="add_folder_popup_backdrop"
        >
          <div
            className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-sm rounded-2xl shadow-2xl p-6"
            id="add_folder_popup"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-sans font-bold text-gray-900 dark:text-white text-sm flex items-center gap-1.5">
                <FolderPlus className="h-4 w-4 text-indigo-500" />
                {t("addFolder")}
              </h3>
              <button
                id="btn_folder_popup_close"
                type="button"
                onClick={() => setFModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateFolderSubmit} className="space-y-4" id="folder_popup_form">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-500 dark:text-gray-400 block">
                  {isAr ? "اسم المجلد" : "Folder Name"}
                </label>
                <input
                  id="input_folder_popup_name"
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder={isAr ? "اسم المجلد الجديد" : "New folder name"}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right"
                  autoFocus
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-gray-500 dark:text-gray-400 block">
                  {isAr ? "تصنيف المجلد" : "Folder Type"}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "bookmark", label: isAr ? "مجلد مواقع" : "Websites" },
                    { id: "email", label: isAr ? "مجلد إيميلات" : "Emails" },
                    { id: "all", label: isAr ? "مشترك" : "Shared" }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewFolderType(opt.id as any)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        newFolderType === opt.id
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-gray-50 dark:bg-gray-950 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-800"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-1" id="folder_popup_actions">
                <button
                  id="btn_folder_popup_cancel"
                  type="button"
                  onClick={() => setFModalOpen(false)}
                  className="px-3.5 py-1.5 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 text-xs font-semibold rounded-lg hover:bg-gray-50 cursor-pointer"
                >
                  {t("cancel")}
                </button>
                <button
                  id="btn_folder_popup_submit"
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          id="add_tag_popup_backdrop"
        >
          <div
            className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 w-full max-w-sm rounded-2xl shadow-2xl p-6"
            id="add_tag_popup"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-sans font-bold text-gray-900 dark:text-white text-sm flex items-center gap-1.5">
                <TagIcon className="h-4 w-4 text-indigo-500" />
                {t("addTag")}
              </h3>
              <button
                id="btn_tag_popup_close"
                type="button"
                onClick={() => setTModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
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
                placeholder={isAr ? "اسم الوسم" : "Tag name"}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-right"
                autoFocus
              />
              <div className="space-y-1.5" id="tag_color_picker_grid">
                <label className="text-[10px] uppercase font-bold text-gray-400 block tracking-widest">
                  {isAr ? "تحديد اللون" : "Select Color"}
                </label>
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
                      className={`h-6 w-6 rounded-full border-2 transition cursor-pointer ${
                        newTagColor === col.hex ? "border-gray-900 dark:border-white scale-110" : "border-transparent"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-1" id="tag_popup_actions">
                <button
                  id="btn_tag_popup_cancel"
                  type="button"
                  onClick={() => setTModalOpen(false)}
                  className="px-3.5 py-1.5 border border-gray-200 dark:border-gray-800 text-gray-700 dark:text-gray-300 text-xs font-semibold rounded-lg hover:bg-gray-50 cursor-pointer"
                >
                  {t("cancel")}
                </button>
                <button
                  id="btn_tag_popup_submit"
                  type="submit"
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer"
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
  const [lockTick, setLockTick] = useState(0);

  return (
    <AppErrorBoundary>
      <FirebaseProvider>
        <ThemeProvider>
          <LanguageProvider>
            <PasswordGate lockSignal={lockTick}>
              <WorkspaceApp onLockApp={() => setLockTick((n) => n + 1)} />
            </PasswordGate>
          </LanguageProvider>
        </ThemeProvider>
      </FirebaseProvider>
    </AppErrorBoundary>
  );
}
