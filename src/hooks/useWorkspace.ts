/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { Bookmark, EmailContact, Folder, Tag, CategoryType, PriorityType, AIPrompt, ApiToken } from "../types";
import {
  LocalDB,
  DEFAULT_SUPABASE_USER_ID,
  normalizeHttpUrl,
  buildFaviconForUrl,
  deriveReadableTitleFromUrl,
  syncActiveGroqTokenCache,
  AI_CHAT_PROVIDERS
} from "../services/db";
import { useFirebase } from "../contexts/FirebaseContext";
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../services/firebase";
import { trackedFetch } from "../services/telemetry";

export interface SupabaseWorkspaceState {
  checked: boolean;
  configured: boolean;
  connected: boolean;
  configuredFrom?: string;
  missingTables: string[];
  tableCounts: Record<string, number>;
  syncing: boolean;
  lastSyncAt: string | null;
  error?: string;
}

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned as T;
}

export function useWorkspace() {
  const { user } = useFirebase();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [emails, setEmails] = useState<EmailContact[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [prompts, setPrompts] = useState<AIPrompt[]>([]);
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [trashBookmarks, setTrashBookmarks] = useState<Bookmark[]>([]);
  const [trashEmails, setTrashEmails] = useState<EmailContact[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const scrubbedLegacyIdsRef = useRef<Set<string>>(new Set());

  const [supabaseState, setSupabaseState] = useState<SupabaseWorkspaceState>({
    checked: false,
    configured: false,
    connected: false,
    missingTables: [],
    tableCounts: {},
    syncing: false,
    lastSyncAt: null
  });

  const tokensRef = useRef<ApiToken[]>(tokens);
  tokensRef.current = tokens;

  const supabaseStateRef = useRef<SupabaseWorkspaceState>(supabaseState);
  supabaseStateRef.current = supabaseState;

  const effectiveUserId = user?.uid || DEFAULT_SUPABASE_USER_ID;

  const getSupabaseCreds = useCallback((overrideTokens?: ApiToken[]) => {
    const list = overrideTokens || tokensRef.current;
    const activeSb =
      list.find((t) => t.provider === "supabase" && t.isActive && t.baseUrl && t.tokenValue) ||
      list.find((t) => t.provider === "supabase" && t.baseUrl && t.tokenValue);
    return {
      supabaseUrl: activeSb?.baseUrl?.trim() || "",
      supabaseKey: activeSb?.tokenValue?.trim() || ""
    };
  }, []);

  const buildSupabaseHeaders = useCallback(
    (overrideTokens?: ApiToken[]): Record<string, string> => {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const { supabaseUrl, supabaseKey } = getSupabaseCreds(overrideTokens);
      if (supabaseUrl) headers["x-supabase-url"] = supabaseUrl;
      if (supabaseKey) headers["x-supabase-key"] = supabaseKey;
      return headers;
    },
    [getSupabaseCreds]
  );

  const refreshSupabaseStatus = useCallback(
    async (overrideTokens?: ApiToken[]): Promise<SupabaseWorkspaceState | null> => {
      try {
        const { supabaseUrl, supabaseKey } = getSupabaseCreds(overrideTokens);
        const resp = await trackedFetch(
          "/api/supabase/status",
          {
            method: "POST",
            headers: buildSupabaseHeaders(overrideTokens),
            body: JSON.stringify({
              userId: effectiveUserId,
              supabaseUrl: supabaseUrl || undefined,
              supabaseKey: supabaseKey || undefined
            })
          },
          "storage"
        );
        const ct = resp.headers.get("content-type") || "";
        if (!ct.includes("application/json")) return null;
        const data = await resp.json().catch(() => null);
        if (!data) return null;

        const counts: Record<string, number> = {};
        for (const [k, v] of Object.entries<any>(data.tables || {})) {
          counts[k] = Number(v?.count || 0);
        }

        const nextState: SupabaseWorkspaceState = {
          checked: true,
          configured: Boolean(
            data.connected ||
              (data.configuredFrom && data.configuredFrom !== "none" && data.configuredFrom !== "error")
          ),
          connected: Boolean(data.connected),
          configuredFrom: data.configuredFrom,
          missingTables: Array.isArray(data.missingTables) ? data.missingTables : [],
          tableCounts: counts,
          syncing: false,
          lastSyncAt: data.connected ? new Date().toISOString() : null,
          error: data.error
        };
        setSupabaseState(nextState);
        return nextState;
      } catch {
        return null;
      }
    },
    [effectiveUserId, getSupabaseCreds, buildSupabaseHeaders]
  );

  const mirrorRowToSupabase = useCallback(
    async (
      table: "bookmarks" | "emails" | "folders" | "tags" | "prompts" | "tokens",
      row: Record<string, any>
    ) => {
      try {
        const { supabaseUrl, supabaseKey } = getSupabaseCreds();
        const currSb = supabaseStateRef.current;
        if (!supabaseUrl && !currSb.connected && !currSb.configured) {
          return;
        }
        await trackedFetch(
          "/api/supabase/save-row",
          {
            method: "POST",
            headers: buildSupabaseHeaders(),
            body: JSON.stringify({
              table,
              userId: effectiveUserId,
              row,
              supabaseUrl: supabaseUrl || undefined,
              supabaseKey: supabaseKey || undefined
            })
          },
          "storage"
        );
        setSupabaseState((prev) => ({
          ...prev,
          lastSyncAt: new Date().toISOString()
        }));
      } catch {
        // Non-blocking background sync
      }
    },
    [effectiveUserId, getSupabaseCreds, buildSupabaseHeaders]
  );

  const deleteRowFromSupabase = useCallback(
    async (table: "bookmarks" | "emails" | "folders" | "tags" | "prompts" | "tokens", id: string) => {
      try {
        const { supabaseUrl, supabaseKey } = getSupabaseCreds();
        const currSb = supabaseStateRef.current;
        if (!supabaseUrl && !currSb.connected && !currSb.configured) {
          return;
        }
        await trackedFetch(
          "/api/supabase/delete-row",
          {
            method: "POST",
            headers: buildSupabaseHeaders(),
            body: JSON.stringify({
              table,
              id,
              userId: effectiveUserId,
              supabaseUrl: supabaseUrl || undefined,
              supabaseKey: supabaseKey || undefined
            })
          },
          "storage"
        );
        setSupabaseState((prev) => ({
          ...prev,
          lastSyncAt: new Date().toISOString()
        }));
      } catch {
        // Non-blocking background sync
      }
    },
    [effectiveUserId, getSupabaseCreds, buildSupabaseHeaders]
  );

  const refreshTrashOnly = useCallback(async () => {
    const trash = await LocalDB.getTrash();
    setTrashBookmarks(trash.bookmarks);
    setTrashEmails(trash.emails);
  }, []);

  const refreshLocalOnly = useCallback(async () => {
    try {
      const [allB, allE, allF, allT, allP, allTok, trash] = await Promise.all([
        LocalDB.getBookmarks(),
        LocalDB.getEmails(),
        LocalDB.getFolders(),
        LocalDB.getTags(),
        LocalDB.getPrompts(),
        LocalDB.getTokens(),
        LocalDB.getTrash()
      ]);

      setBookmarks(allB);
      setEmails(allE);
      setFolders(allF);
      setTags(allT);
      setPrompts(allP);
      setTokens(allTok);
      syncActiveGroqTokenCache(allTok);
      setTrashBookmarks(trash.bookmarks);
      setTrashEmails(trash.emails);
      return allTok;
    } catch (err) {
      console.error("Failed to re-index storage layer:", err);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  // Firestore / Local Listeners
  useEffect(() => {
    let active = true;
    if (!user) {
      refreshLocalOnly().then((loadedTokens) => {
        if (active) {
          refreshSupabaseStatus(loadedTokens).catch(() => {});
        }
      });
      return () => {
        active = false;
      };
    }

    setLoading(true);
    const uid = user.uid;

    const unsubBookmarks = onSnapshot(
      collection(db, "users", uid, "bookmarks"),
      (snapshot) => {
        const list: Bookmark[] = [];
        snapshot.forEach((docSnap) => {
          const item = docSnap.data() as Bookmark;
          const docId = docSnap.id;
          if (item?.id === "seed-b-3" || item?.url === "https://broken-link-example-dead.local") {
            if (!scrubbedLegacyIdsRef.current.has(docId)) {
              scrubbedLegacyIdsRef.current.add(docId);
              deleteDoc(doc(db, "users", uid, "bookmarks", docId)).catch(() => {});
            }
            return;
          }
          list.push(item);
        });
        setBookmarks(list);
      },
      (error) => console.warn(`Firestore listener (users/${uid}/bookmarks) error:`, error)
    );

    const unsubEmails = onSnapshot(
      collection(db, "users", uid, "emails"),
      (snapshot) => {
        const list: EmailContact[] = [];
        snapshot.forEach((docSnap) => list.push(docSnap.data() as EmailContact));
        setEmails(list);
      },
      (error) => console.warn(`Firestore listener (users/${uid}/emails) error:`, error)
    );

    const unsubFolders = onSnapshot(
      collection(db, "users", uid, "folders"),
      (snapshot) => {
        const list: Folder[] = [];
        snapshot.forEach((docSnap) => list.push(docSnap.data() as Folder));
        setFolders(list);
      },
      (error) => console.warn(`Firestore listener (users/${uid}/folders) error:`, error)
    );

    const unsubTags = onSnapshot(
      collection(db, "users", uid, "tags"),
      (snapshot) => {
        const list: Tag[] = [];
        snapshot.forEach((docSnap) => list.push(docSnap.data() as Tag));
        setTags(list);
      },
      (error) => console.warn(`Firestore listener (users/${uid}/tags) error:`, error)
    );

    const unsubPrompts = onSnapshot(
      collection(db, "users", uid, "prompts"),
      (snapshot) => {
        const list: AIPrompt[] = [];
        snapshot.forEach((docSnap) => list.push(docSnap.data() as AIPrompt));
        setPrompts(list);
      },
      (error) => console.warn(`Firestore listener (users/${uid}/prompts) error:`, error)
    );

    const unsubTokens = onSnapshot(
      collection(db, "users", uid, "tokens"),
      (snapshot) => {
        const list: ApiToken[] = [];
        snapshot.forEach((docSnap) => list.push(docSnap.data() as ApiToken));
        list.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
        setTokens(list);
        syncActiveGroqTokenCache(list);
      },
      (error) => console.warn(`Firestore listener (users/${uid}/tokens) error:`, error)
    );

    refreshTrashOnly().finally(() => {
      setLoading(false);
      refreshSupabaseStatus().catch(() => {});
    });

    return () => {
      unsubBookmarks();
      unsubEmails();
      unsubFolders();
      unsubTags();
      unsubPrompts();
      unsubTokens();
    };
  }, [user, refreshLocalOnly, refreshTrashOnly, refreshSupabaseStatus]);

  // First-login migration to users/{uid}
  useEffect(() => {
    if (!user) return;

    const migrateData = async () => {
      try {
        const migrationKey = `sm_migrated_${user.uid}`;
        if (localStorage.getItem(migrationKey) === "true") {
          return;
        }

        const [localB, localE, localF, localT, localP, localTok] = await Promise.all([
          LocalDB.getBookmarks(),
          LocalDB.getEmails(),
          LocalDB.getFolders(),
          LocalDB.getTags(),
          LocalDB.getPrompts(),
          LocalDB.getTokens()
        ]);

        for (const f of localF) {
          const fId = f.id.startsWith("folder-") ? "f-" + Math.random().toString(36).substring(2, 9) : f.id;
          await setDoc(doc(db, "users", user.uid, "folders", fId), stripUndefined({ ...f, id: fId, userId: user.uid }));
        }

        for (const t of localT) {
          const tId = t.id.startsWith("tag-") ? "t-" + Math.random().toString(36).substring(2, 9) : t.id;
          await setDoc(doc(db, "users", user.uid, "tags", tId), stripUndefined({ ...t, id: tId, userId: user.uid }));
        }

        for (const b of localB) {
          const bId = b.id.startsWith("seed-") ? "b-" + Math.random().toString(36).substring(2, 9) : b.id;
          await setDoc(doc(db, "users", user.uid, "bookmarks", bId), stripUndefined({ ...b, id: bId, userId: user.uid }));
        }

        for (const e of localE) {
          const eId = e.id.startsWith("seed-") ? "e-" + Math.random().toString(36).substring(2, 9) : e.id;
          await setDoc(doc(db, "users", user.uid, "emails", eId), stripUndefined({ ...e, id: eId, userId: user.uid }));
        }

        for (const p of localP) {
          const pId = p.id.startsWith("seed-") ? "p-" + Math.random().toString(36).substring(2, 9) : p.id;
          await setDoc(doc(db, "users", user.uid, "prompts", pId), stripUndefined({ ...p, id: pId }));
        }

        for (const tok of localTok) {
          const tokId = tok.id.startsWith("tok-") ? tok.id : "tok-" + Math.random().toString(36).substring(2, 10);
          await setDoc(doc(db, "users", user.uid, "tokens", tokId), stripUndefined({ ...tok, id: tokId, userId: user.uid }));
        }

        localStorage.setItem(migrationKey, "true");
      } catch (err) {
        console.error("Auto-migration of local storage items to Firestore failed:", err);
      }
    };

    migrateData();
  }, [user]);

  const refreshAll = useCallback(async () => {
    if (!user) {
      await refreshLocalOnly();
    } else {
      await refreshTrashOnly();
    }
  }, [user, refreshLocalOnly, refreshTrashOnly]);

  const saveBookmark = useCallback(
    async (b: Omit<Bookmark, "id" | "createdAt" | "updatedAt"> & { id?: string }) => {
      const normalizedUrl = normalizeHttpUrl(b.url);
      if (!normalizedUrl) {
        throw new Error("رابط الموقع مطلوب");
      }
      const cleanTitle = (b.title || "").trim() || deriveReadableTitleFromUrl(normalizedUrl) || normalizedUrl;
      const favicon = b.faviconUrl || buildFaviconForUrl(normalizedUrl);

      if (!user) {
        const saved = await LocalDB.saveBookmark({
          ...b,
          url: normalizedUrl,
          title: cleanTitle,
          faviconUrl: favicon
        });
        await refreshLocalOnly();
        mirrorRowToSupabase("bookmarks", saved);
        return saved;
      }

      const uid = user.uid;
      const id = b.id || "b-" + Math.random().toString(36).substring(2, 9);
      const path = `users/${uid}/bookmarks/${id}`;
      const rawPayload: Bookmark = {
        id,
        userId: uid,
        url: normalizedUrl,
        title: cleanTitle,
        description: b.description || "",
        category: b.category || CategoryType.OTHER,
        tags: b.tags || [],
        favorite: Boolean(b.favorite),
        folderId: b.folderId || undefined,
        isBroken: Boolean(b.isBroken),
        faviconUrl: favicon || undefined,
        visitCount: typeof b.visitCount === "number" ? b.visitCount : 0,
        createdAt: (b as any).createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const payload = stripUndefined(rawPayload);

      try {
        await setDoc(doc(db, "users", uid, "bookmarks", id), payload);
        mirrorRowToSupabase("bookmarks", payload);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user, refreshLocalOnly, mirrorRowToSupabase]
  );

  const deleteBookmark = useCallback(
    async (id: string, permanent: boolean = false) => {
      if (!user) {
        await LocalDB.deleteBookmark(id, permanent);
        await refreshLocalOnly();
        deleteRowFromSupabase("bookmarks", id);
        return;
      }

      const target = bookmarks.find((x) => x.id === id);
      if (target && !permanent) {
        const trash: Bookmark[] = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
        if (!trash.some((x) => x.id === target.id)) {
          trash.push(target);
          localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash));
        }
      }

      const uid = user.uid;
      const path = `users/${uid}/bookmarks/${id}`;
      try {
        await deleteDoc(doc(db, "users", uid, "bookmarks", id));
        deleteRowFromSupabase("bookmarks", id);
        await refreshTrashOnly();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, bookmarks, refreshLocalOnly, refreshTrashOnly, deleteRowFromSupabase]
  );

  const deleteBrokenBookmarks = useCallback(
    async (ids?: string[], permanent: boolean = false): Promise<number> => {
      const targetList =
        ids && ids.length > 0
          ? bookmarks.filter((b) => ids.includes(b.id))
          : bookmarks.filter((b) => Boolean(b.isBroken));

      if (targetList.length === 0) return 0;
      const targetIds = targetList.map((b) => b.id);

      if (!user) {
        const removedCount = await LocalDB.deleteBookmarksBatch(targetIds, permanent);
        await refreshLocalOnly();
        for (const tid of targetIds) {
          deleteRowFromSupabase("bookmarks", tid);
        }
        return removedCount;
      }

      if (!permanent) {
        const trash: Bookmark[] = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
        const trashIds = new Set(trash.map((x) => x.id));
        for (const bm of targetList) {
          if (!trashIds.has(bm.id)) {
            trash.push(bm);
            trashIds.add(bm.id);
          }
        }
        localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash));
      }

      const uid = user.uid;
      let deletedCount = 0;
      for (const bm of targetList) {
        const path = `users/${uid}/bookmarks/${bm.id}`;
        try {
          await deleteDoc(doc(db, "users", uid, "bookmarks", bm.id));
          deleteRowFromSupabase("bookmarks", bm.id);
          deletedCount++;
        } catch (error) {
          handleFirestoreError(error, OperationType.DELETE, path);
        }
      }
      await refreshTrashOnly();
      return deletedCount;
    },
    [user, bookmarks, refreshLocalOnly, refreshTrashOnly, deleteRowFromSupabase]
  );

  const saveEmail = useCallback(
    async (e: Omit<EmailContact, "id" | "createdAt" | "updatedAt"> & { id?: string }) => {
      if (!user) {
        const saved = await LocalDB.saveEmail(e);
        await refreshLocalOnly();
        mirrorRowToSupabase("emails", saved);
        return saved;
      }

      const uid = user.uid;
      const id = e.id || "e-" + Math.random().toString(36).substring(2, 9);
      const path = `users/${uid}/emails/${id}`;
      const rawPayload: EmailContact = {
        id,
        userId: uid,
        email: e.email,
        name: e.name || undefined,
        domain: e.domain || e.email.split("@")[1]?.toLowerCase() || "example.com",
        company: e.company || undefined,
        category: e.category || CategoryType.OTHER,
        tags: e.tags || [],
        favorite: Boolean(e.favorite),
        priority: e.priority || PriorityType.MEDIUM,
        folderId: e.folderId || undefined,
        notes: e.notes || undefined,
        lastContacted: e.lastContacted || undefined,
        communicationCount: typeof e.communicationCount === "number" ? e.communicationCount : 0,
        verified: e.verified ?? false,
        isDisposable: e.isDisposable ?? false,
        createdAt: (e as any).createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const payload = stripUndefined(rawPayload);

      try {
        await setDoc(doc(db, "users", uid, "emails", id), payload);
        mirrorRowToSupabase("emails", payload);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user, refreshLocalOnly, mirrorRowToSupabase]
  );

  const deleteEmail = useCallback(
    async (id: string) => {
      const target = emails.find((x) => x.id === id);
      if (target && user) {
        const trash = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
        trash.push(target);
        localStorage.setItem("sm_trash_emails", JSON.stringify(trash));
      }

      if (!user) {
        await LocalDB.deleteEmail(id);
        await refreshLocalOnly();
        deleteRowFromSupabase("emails", id);
        return;
      }

      const uid = user.uid;
      const path = `users/${uid}/emails/${id}`;
      try {
        await deleteDoc(doc(db, "users", uid, "emails", id));
        deleteRowFromSupabase("emails", id);
        await refreshTrashOnly();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, emails, refreshLocalOnly, refreshTrashOnly, deleteRowFromSupabase]
  );

  const saveFolder = useCallback(
    async (f: Omit<Folder, "id" | "createdAt" | "userId"> & { id?: string; userId?: string; createdAt?: string }) => {
      if (!user) {
        const saved = await LocalDB.saveFolder({ userId: DEFAULT_SUPABASE_USER_ID, ...f } as any);
        await refreshLocalOnly();
        mirrorRowToSupabase("folders", saved);
        return saved;
      }

      const uid = user.uid;
      const id = f.id || "f-" + Math.random().toString(36).substring(2, 9);
      const path = `users/${uid}/folders/${id}`;
      const payload: Folder = {
        id,
        userId: uid,
        name: f.name,
        parentId: f.parentId || null,
        type: f.type || "all",
        createdAt: f.createdAt || new Date().toISOString()
      };

      try {
        await setDoc(doc(db, "users", uid, "folders", id), payload);
        mirrorRowToSupabase("folders", payload);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user, refreshLocalOnly, mirrorRowToSupabase]
  );

  const saveTag = useCallback(
    async (t: Omit<Tag, "id" | "userId"> & { id?: string; userId?: string }) => {
      if (!user) {
        const saved = await LocalDB.saveTag({ userId: DEFAULT_SUPABASE_USER_ID, ...t } as any);
        await refreshLocalOnly();
        mirrorRowToSupabase("tags", saved);
        return saved;
      }

      const uid = user.uid;
      const id = t.id || "t-" + Math.random().toString(36).substring(2, 9);
      const path = `users/${uid}/tags/${id}`;
      const payload: Tag = {
        id,
        userId: uid,
        name: t.name,
        color: t.color
      };

      try {
        await setDoc(doc(db, "users", uid, "tags", id), payload);
        mirrorRowToSupabase("tags", payload);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user, refreshLocalOnly, mirrorRowToSupabase]
  );

  const deleteFolder = useCallback(
    async (id: string) => {
      if (!user) {
        await LocalDB.deleteFolder(id);
        await refreshLocalOnly();
        deleteRowFromSupabase("folders", id);
        return;
      }
      const uid = user.uid;
      const path = `users/${uid}/folders/${id}`;
      try {
        await deleteDoc(doc(db, "users", uid, "folders", id));
        deleteRowFromSupabase("folders", id);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, refreshLocalOnly, deleteRowFromSupabase]
  );

  const deleteTag = useCallback(
    async (id: string) => {
      if (!user) {
        await LocalDB.deleteTag(id);
        await refreshLocalOnly();
        deleteRowFromSupabase("tags", id);
        return;
      }
      const uid = user.uid;
      const path = `users/${uid}/tags/${id}`;
      try {
        await deleteDoc(doc(db, "users", uid, "tags", id));
        deleteRowFromSupabase("tags", id);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, refreshLocalOnly, deleteRowFromSupabase]
  );

  const restoreBookmark = useCallback(
    async (id: string) => {
      const trash: Bookmark[] = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
      const target = trash.find((x) => x.id === id);
      if (target) {
        await saveBookmark(target);
        localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash.filter((x) => x.id !== id)));
      }
      if (!user) {
        await refreshLocalOnly();
      } else {
        await refreshTrashOnly();
      }
    },
    [user, saveBookmark, refreshLocalOnly, refreshTrashOnly]
  );

  const restoreEmail = useCallback(
    async (id: string) => {
      const trash: EmailContact[] = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
      const target = trash.find((x) => x.id === id);
      if (target) {
        await saveEmail(target);
        localStorage.setItem("sm_trash_emails", JSON.stringify(trash.filter((x) => x.id !== id)));
      }
      if (!user) {
        await refreshLocalOnly();
      } else {
        await refreshTrashOnly();
      }
    },
    [user, saveEmail, refreshLocalOnly, refreshTrashOnly]
  );

  const purgeBookmarkPermanently = useCallback(
    async (id: string) => {
      const trash: Bookmark[] = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
      localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash.filter((x) => x.id !== id)));
      await refreshTrashOnly();
    },
    [refreshTrashOnly]
  );

  const purgeEmailPermanently = useCallback(
    async (id: string) => {
      const trash: EmailContact[] = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
      localStorage.setItem("sm_trash_emails", JSON.stringify(trash.filter((x) => x.id !== id)));
      await refreshTrashOnly();
    },
    [refreshTrashOnly]
  );

  const clearTrashBin = useCallback(async () => {
    localStorage.removeItem("sm_trash_bookmarks");
    localStorage.removeItem("sm_trash_emails");
    await refreshTrashOnly();
  }, [refreshTrashOnly]);

  const registerEmailTouchPoint = useCallback(
    async (id: string) => {
      const contact = emails.find((x) => x.id === id);
      if (contact) {
        await saveEmail({
          ...contact,
          communicationCount: (contact.communicationCount || 0) + 1,
          lastContacted: new Date().toISOString()
        });
      }
    },
    [emails, saveEmail]
  );

  const registerBookmarkVisit = useCallback(
    async (id: string) => {
      const bookmark = bookmarks.find((x) => x.id === id);
      if (bookmark) {
        await saveBookmark({
          ...bookmark,
          visitCount: (bookmark.visitCount || 0) + 1
        });
      }
    },
    [bookmarks, saveBookmark]
  );

  const probeBookmarksReachability = useCallback(async () => {
    const allResults: Record<string, { reachable: boolean; status: number | null; error?: string }> = {};
    if (bookmarks.length === 0) return allResults;

    const uniqueUrls = Array.from(new Set(bookmarks.map((b) => b.url).filter(Boolean)));
    for (let i = 0; i < uniqueUrls.length; i += 50) {
      const chunk = uniqueUrls.slice(i, i + 50);
      const res = await trackedFetch(
        "/api/check-urls",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ urls: chunk })
        },
        "audit"
      );
      const ct = res.headers.get("content-type") || "";
      if (!res.ok || !ct.includes("application/json")) {
        throw new Error(`URL audit endpoint unavailable (${res.status})`);
      }
      const data = await res.json();
      Object.assign(allResults, data.results || {});
    }
    return allResults;
  }, [bookmarks]);

  const auditAllSavedWebsites = useCallback(async (): Promise<number> => {
    if (bookmarks.length === 0) return 0;
    const results = await probeBookmarksReachability();

    let brokenDiscovered = 0;
    for (const bm of bookmarks) {
      const check = results[bm.url];
      if (!check) continue;
      const isBroken = !check.reachable;
      if (isBroken) brokenDiscovered++;
      if (Boolean(bm.isBroken) !== isBroken) {
        await saveBookmark({ ...bm, isBroken });
      }
    }
    return brokenDiscovered;
  }, [bookmarks, probeBookmarksReachability, saveBookmark]);

  const scanAndDeleteBrokenBookmarks = useCallback(
    async (permanent: boolean = false): Promise<{ scanned: number; deleted: number }> => {
      if (bookmarks.length === 0) return { scanned: 0, deleted: 0 };
      const results = await probeBookmarksReachability();
      const brokenIds = bookmarks
        .filter((bm) => {
          const check = results[bm.url];
          return check ? !check.reachable : Boolean(bm.isBroken);
        })
        .map((bm) => bm.id);

      const deleted = brokenIds.length > 0 ? await deleteBrokenBookmarks(brokenIds, permanent) : 0;
      return { scanned: bookmarks.length, deleted };
    },
    [bookmarks, probeBookmarksReachability, deleteBrokenBookmarks]
  );

  const importBookmarksHTML = useCallback(
    async (htmlText: string): Promise<number> => {
      let importedItemsCount = 0;
      try {
        const anchorRegex = /<a\s+(?:[^>]*?\s+)?href="([^"]*)"[^>]*>(.*?)<\/a>/gi;
        let match;
        const bPayloads: { url: string; title: string }[] = [];

        while ((match = anchorRegex.exec(htmlText)) !== null) {
          const urlStr = match[1];
          const titleStr = match[2] || "Imported Link";
          const cleanTitle = titleStr.replace(/<[^>]*>/g, "").trim();

          if (urlStr && urlStr.startsWith("http")) {
            bPayloads.push({ url: urlStr, title: cleanTitle });
          }
        }

        for (const item of bPayloads) {
          let categoryVal = CategoryType.OTHER;
          if (item.url.includes("github") || item.url.includes("dev") || item.url.includes("stackoverflow")) {
            categoryVal = CategoryType.TECH;
          } else if (item.url.includes("google") || item.url.includes("drive") || item.url.includes("doc")) {
            categoryVal = CategoryType.WORK;
          } else if (item.url.includes("wikipedia") || item.url.includes("edu") || item.url.includes("course")) {
            categoryVal = CategoryType.STUDY;
          }

          await saveBookmark({
            url: item.url,
            title: item.title,
            description: "Imported via Netscape HTML browser bookmarks.",
            category: categoryVal,
            favorite: false,
            tags: ["imported", "browser-bookmark"],
            isBroken: false,
            faviconUrl: buildFaviconForUrl(item.url),
            userId: user?.uid || DEFAULT_SUPABASE_USER_ID
          });
          importedItemsCount++;
        }
      } catch (err) {
        console.error("Bookmarks parser failed:", err);
      }
      return importedItemsCount;
    },
    [saveBookmark, user]
  );

  const mergeDuplicates = useCallback(async (): Promise<{ mergedBookmarks: number; mergedEmails: number }> => {
    let mergedBCount = 0;
    let mergedECount = 0;

    const seenUrls: Record<string, Bookmark> = {};
    for (const b of bookmarks) {
      const normalizedUrl = b.url.toLowerCase().replace(/\/$/, "");
      if (!seenUrls[normalizedUrl]) {
        seenUrls[normalizedUrl] = b;
      } else {
        const original = { ...seenUrls[normalizedUrl] };
        original.tags = Array.from(new Set([...original.tags, ...b.tags]));
        original.description = original.description || b.description;
        original.favorite = original.favorite || b.favorite;
        seenUrls[normalizedUrl] = original;

        await saveBookmark(original);
        await deleteBookmark(b.id);
        mergedBCount++;
      }
    }

    const seenEmails: Record<string, EmailContact> = {};
    for (const e of emails) {
      const normalizedMail = e.email.toLowerCase().trim();
      if (!seenEmails[normalizedMail]) {
        seenEmails[normalizedMail] = e;
      } else {
        const original = { ...seenEmails[normalizedMail] };
        original.tags = Array.from(new Set([...original.tags, ...e.tags]));
        original.notes = original.notes ? `${original.notes}\n${e.notes || ""}`.trim() : e.notes;
        original.favorite = original.favorite || e.favorite;
        original.communicationCount = (original.communicationCount || 0) + (e.communicationCount || 0);
        if (e.priority === PriorityType.HIGH) {
          original.priority = PriorityType.HIGH;
        }
        seenEmails[normalizedMail] = original;

        await saveEmail(original);
        await deleteEmail(e.id);
        mergedECount++;
      }
    }

    return {
      mergedBookmarks: mergedBCount,
      mergedEmails: mergedECount
    };
  }, [bookmarks, emails, saveBookmark, deleteBookmark, saveEmail, deleteEmail]);

  const savePrompt = useCallback(
    async (p: Omit<AIPrompt, "id" | "createdAt"> & { id?: string }) => {
      if (!user) {
        const saved = await LocalDB.savePrompt(p);
        await refreshLocalOnly();
        mirrorRowToSupabase("prompts", saved);
        return saved;
      }

      const uid = user.uid;
      const id = p.id || "p-" + Math.random().toString(36).substring(2, 9);
      const path = `users/${uid}/prompts/${id}`;
      const payload: AIPrompt = {
        id,
        titleAr: p.titleAr,
        titleEn: p.titleEn,
        promptText: p.promptText,
        targetProvider: p.targetProvider,
        categoryAr: p.categoryAr,
        categoryEn: p.categoryEn,
        createdAt: (p as any).createdAt || new Date().toISOString()
      };

      try {
        await setDoc(doc(db, "users", uid, "prompts", id), payload);
        mirrorRowToSupabase("prompts", payload);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user, refreshLocalOnly, mirrorRowToSupabase]
  );

  const deletePrompt = useCallback(
    async (id: string) => {
      if (!user) {
        await LocalDB.deletePrompt(id);
        await refreshLocalOnly();
        deleteRowFromSupabase("prompts", id);
        return;
      }

      const uid = user.uid;
      const path = `users/${uid}/prompts/${id}`;
      try {
        await deleteDoc(doc(db, "users", uid, "prompts", id));
        deleteRowFromSupabase("prompts", id);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, refreshLocalOnly, deleteRowFromSupabase]
  );

  const saveToken = useCallback(
    async (t: Omit<ApiToken, "id" | "createdAt" | "updatedAt" | "userId"> & { id?: string; userId?: string; createdAt?: string }) => {
      if (!user) {
        const saved = await LocalDB.saveToken({ ...t, userId: DEFAULT_SUPABASE_USER_ID });
        const loaded = await refreshLocalOnly();
        if (saved.provider === "supabase") {
          refreshSupabaseStatus(loaded).catch(() => {});
        }
        mirrorRowToSupabase("tokens", saved);
        return saved;
      }

      const uid = user.uid;
      const id = t.id || "tok-" + Math.random().toString(36).substring(2, 10);
      const path = `users/${uid}/tokens/${id}`;

      const rawPayload: ApiToken = {
        id,
        userId: uid,
        name: String(t.name || "").slice(0, 200),
        provider: t.provider,
        tokenValue: String(t.tokenValue || "").slice(0, 4096),
        baseUrl: t.baseUrl ? String(t.baseUrl).slice(0, 2048) : undefined,
        model: t.model ? String(t.model).slice(0, 256) : undefined,
        environment: t.environment || "production",
        notes: t.notes ? String(t.notes).slice(0, 4096) : undefined,
        isActive: Boolean(t.isActive),
        favorite: Boolean(t.favorite),
        lastVerifiedAt: t.lastVerifiedAt || undefined,
        verifiedStatus: t.verifiedStatus || undefined,
        verifiedDetail: t.verifiedDetail ? String(t.verifiedDetail).slice(0, 512) : undefined,
        createdAt: t.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const payload = stripUndefined(rawPayload);

      try {
        if (AI_CHAT_PROVIDERS.has(String(payload.provider || "").toLowerCase()) && payload.isActive) {
          for (const existingTok of tokens) {
            if (
              AI_CHAT_PROVIDERS.has(String(existingTok.provider || "").toLowerCase()) &&
              existingTok.isActive &&
              existingTok.id !== id
            ) {
              const deactivated = stripUndefined({
                ...existingTok,
                isActive: false,
                updatedAt: new Date().toISOString()
              });
              await setDoc(doc(db, "users", uid, "tokens", existingTok.id), deactivated);
            }
          }
        }
        await setDoc(doc(db, "users", uid, "tokens", id), payload);
        mirrorRowToSupabase("tokens", payload);
        return payload;
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user, tokens, refreshLocalOnly, refreshSupabaseStatus, mirrorRowToSupabase]
  );

  const deleteToken = useCallback(
    async (id: string) => {
      if (!user) {
        await LocalDB.deleteToken(id);
        await refreshLocalOnly();
        deleteRowFromSupabase("tokens", id);
        return;
      }

      const uid = user.uid;
      const path = `users/${uid}/tokens/${id}`;
      try {
        await deleteDoc(doc(db, "users", uid, "tokens", id));
        deleteRowFromSupabase("tokens", id);
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user, refreshLocalOnly, deleteRowFromSupabase]
  );

  const pushAllToSupabase = useCallback(async () => {
    setSupabaseState((prev) => ({ ...prev, syncing: true }));
    try {
      const { supabaseUrl, supabaseKey } = getSupabaseCreds();
      const resp = await trackedFetch(
        "/api/supabase/push",
        {
          method: "POST",
          headers: buildSupabaseHeaders(),
          body: JSON.stringify({
            userId: effectiveUserId,
            supabaseUrl: supabaseUrl || undefined,
            supabaseKey: supabaseKey || undefined,
            tables: {
              bookmarks,
              emails,
              folders,
              tags,
              prompts,
              tokens
            }
          })
        },
        "storage"
      );
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.ok) {
        throw new Error(data?.error || Object.values(data?.errors || {})[0] || "Push failed");
      }
      await refreshSupabaseStatus();
      return data.counts as Record<string, number>;
    } finally {
      setSupabaseState((prev) => ({ ...prev, syncing: false }));
    }
  }, [effectiveUserId, bookmarks, emails, folders, tags, prompts, tokens, getSupabaseCreds, buildSupabaseHeaders, refreshSupabaseStatus]);

  const pullAllFromSupabase = useCallback(
    async (allUsers: boolean = false) => {
      setSupabaseState((prev) => ({ ...prev, syncing: true }));
      try {
        const { supabaseUrl, supabaseKey } = getSupabaseCreds();
        const resp = await trackedFetch(
          "/api/supabase/pull",
          {
            method: "POST",
            headers: buildSupabaseHeaders(),
            body: JSON.stringify({
              userId: effectiveUserId,
              allUsers,
              supabaseUrl: supabaseUrl || undefined,
              supabaseKey: supabaseKey || undefined
            })
          },
          "storage"
        );
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.ok) {
          throw new Error(data?.error || Object.values(data?.errors || {})[0] || "Pull failed");
        }
        const pulled = data.tables || {};
        for (const f of pulled.folders || []) await saveFolder(f);
        for (const tg of pulled.tags || []) await saveTag(tg);
        for (const b of pulled.bookmarks || []) await saveBookmark(b);
        for (const e of pulled.emails || []) await saveEmail(e);
        for (const pr of pulled.prompts || []) await savePrompt(pr);
        for (const tk of pulled.tokens || []) await saveToken(tk);
        await refreshSupabaseStatus();
        return pulled as Record<string, any[]>;
      } finally {
        setSupabaseState((prev) => ({ ...prev, syncing: false }));
      }
    },
    [effectiveUserId, getSupabaseCreds, buildSupabaseHeaders, saveFolder, saveTag, saveBookmark, saveEmail, savePrompt, saveToken, refreshSupabaseStatus]
  );

  return {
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
    saveEmail,
    deleteEmail,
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
    registerEmailTouchPoint,
    registerBookmarkVisit,
    auditAllSavedWebsites,
    scanAndDeleteBrokenBookmarks,
    importBookmarksHTML,
    mergeDuplicates
  };
}
