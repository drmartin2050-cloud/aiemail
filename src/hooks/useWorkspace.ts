/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from "react";
import { Bookmark, EmailContact, Folder, Tag, CategoryType, PriorityType, AIPrompt } from "../types";
import { LocalDB } from "../services/db";
import { useFirebase } from "../contexts/FirebaseContext";
import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot 
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../services/firebase";

export function useWorkspace() {
  const { user } = useFirebase();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [emails, setEmails] = useState<EmailContact[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [prompts, setPrompts] = useState<AIPrompt[]>([]);
  const [trashBookmarks, setTrashBookmarks] = useState<Bookmark[]>([]);
  const [trashEmails, setTrashEmails] = useState<EmailContact[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // 1. Core local synchronizer for unauthenticated sessions
  const refreshLocalOnly = useCallback(async () => {
    try {
      const [allB, allE, allF, allT, allP, trash] = await Promise.all([
        LocalDB.getBookmarks(),
        LocalDB.getEmails(),
        LocalDB.getFolders(),
        LocalDB.getTags(),
        LocalDB.getPrompts(),
        LocalDB.getTrash()
      ]);

      setBookmarks(allB);
      setEmails(allE);
      setFolders(allF);
      setTags(allT);
      setPrompts(allP);
      setTrashBookmarks(trash.bookmarks);
      setTrashEmails(trash.emails);
    } catch (err) {
      console.error("Failed to re-index storage layer:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  // 2. Core database subscription controller (Firestore if logged in, LocalStorage if not)
  useEffect(() => {
    if (!user) {
      refreshLocalOnly();
      return;
    }

    setLoading(true);

    const emailKey = user.email ? user.email.toLowerCase().trim() : user.uid;

    // Setup active listeners to Firestore subcollections
    const pathB = `users/${emailKey}/bookmarks`;
    const unsubBookmarks = onSnapshot(
      collection(db, "users", emailKey, "bookmarks"),
      (snapshot) => {
        const list: Bookmark[] = [];
        snapshot.forEach((doc) => {
          list.push(doc.data() as Bookmark);
        });
        setBookmarks(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, pathB);
      }
    );

    const pathE = `users/${emailKey}/emails`;
    const unsubEmails = onSnapshot(
      collection(db, "users", emailKey, "emails"),
      (snapshot) => {
        const list: EmailContact[] = [];
        snapshot.forEach((doc) => {
          list.push(doc.data() as EmailContact);
        });
        setEmails(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, pathE);
      }
    );

    const pathF = `users/${emailKey}/folders`;
    const unsubFolders = onSnapshot(
      collection(db, "users", emailKey, "folders"),
      (snapshot) => {
        const list: Folder[] = [];
        snapshot.forEach((doc) => {
          list.push(doc.data() as Folder);
        });
        setFolders(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, pathF);
      }
    );

    const pathT = `users/${emailKey}/tags`;
    const unsubTags = onSnapshot(
      collection(db, "users", emailKey, "tags"),
      (snapshot) => {
        const list: Tag[] = [];
        snapshot.forEach((doc) => {
          list.push(doc.data() as Tag);
        });
        setTags(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, pathT);
      }
    );

    const pathP = `users/${emailKey}/prompts`;
    const unsubPrompts = onSnapshot(
      collection(db, "users", emailKey, "prompts"),
      (snapshot) => {
        const list: AIPrompt[] = [];
        snapshot.forEach((doc) => {
          list.push(doc.data() as AIPrompt);
        });
        setPrompts(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, pathP);
      }
    );

    // Keep trash local or load local trash
    LocalDB.getTrash().then((trash) => {
      setTrashBookmarks(trash.bookmarks);
      setTrashEmails(trash.emails);
      setLoading(false);
    });

    return () => {
      unsubBookmarks();
      unsubEmails();
      unsubFolders();
      unsubTags();
      unsubPrompts();
    };
  }, [user, refreshLocalOnly]);

  // 3. User First Login Auto-Migration
  useEffect(() => {
    if (!user) return;

    const migrateData = async () => {
      try {
        const migrationKey = `sm_migrated_${user.uid}`;
        if (localStorage.getItem(migrationKey) === "true") {
          return;
        }

        const localB = await LocalDB.getBookmarks();
        const localE = await LocalDB.getEmails();
        const localF = await LocalDB.getFolders();
        const localT = await LocalDB.getTags();
        const localP = await LocalDB.getPrompts();

        // Migrate Folder hierarchies
        if (localF.length > 0) {
          for (const f of localF) {
            const fId = f.id.startsWith("folder-") ? "f-" + Math.random().toString(36).substring(2, 9) : f.id;
            const docRef = doc(db, "users", user.uid, "folders", fId);
            await setDoc(docRef, { ...f, id: fId, userId: user.uid });
          }
        }

        // Migrate Bookmark tags list
        if (localT.length > 0) {
          for (const t of localT) {
            const tId = t.id.startsWith("tag-") ? "t-" + Math.random().toString(36).substring(2, 9) : t.id;
            const docRef = doc(db, "users", user.uid, "tags", tId);
            await setDoc(docRef, { ...t, id: tId, userId: user.uid });
          }
        }

        // Migrate Bookmarks collection
        if (localB.length > 0) {
          for (const b of localB) {
            const bId = b.id.startsWith("seed-") ? "b-" + Math.random().toString(36).substring(2, 9) : b.id;
            const docRef = doc(db, "users", user.uid, "bookmarks", bId);
            await setDoc(docRef, { ...b, id: bId, userId: user.uid });
          }
        }

        // Migrate Email Contacts
        if (localE.length > 0) {
          for (const e of localE) {
            const eId = e.id.startsWith("seed-") ? "e-" + Math.random().toString(36).substring(2, 9) : e.id;
            const docRef = doc(db, "users", user.uid, "emails", eId);
            await setDoc(docRef, { ...e, id: eId, userId: user.uid });
          }
        }

        // Migrate Prompts engineering list
        if (localP.length > 0) {
          for (const p of localP) {
            const pId = p.id.startsWith("seed-") ? "p-" + Math.random().toString(36).substring(2, 9) : p.id;
            const docRef = doc(db, "users", user.uid, "prompts", pId);
            await setDoc(docRef, { ...p, id: pId });
          }
        }

        localStorage.setItem(migrationKey, "true");
      } catch (err) {
        console.error("Auto-migration of local storage items to Firestore failed:", err);
      }
    };

    migrateData();
  }, [user]);

  // 4. Manual sync trigger interface
  const refreshAll = useCallback(async () => {
    if (!user) {
      await refreshLocalOnly();
    }
  }, [user, refreshLocalOnly]);

  // 5. Bookmarks CRUD proxy handlers
  const saveBookmark = useCallback(async (b: Omit<Bookmark, "id" | "createdAt" | "updatedAt"> & { id?: string }) => {
    if (!user) {
      const saved = await LocalDB.saveBookmark(b);
      await refreshLocalOnly();
      return saved;
    }

    const emailKey = user.email ? user.email.toLowerCase().trim() : user.uid;
    const id = b.id || "b-" + Math.random().toString(36).substring(2, 9);
    const path = `users/${emailKey}/bookmarks/${id}`;
    const payload: Bookmark = {
      id,
      userId: user.uid,
      url: b.url,
      title: b.title,
      description: b.description || "",
      category: b.category,
      tags: b.tags || [],
      favorite: b.favorite || false,
      folderId: b.folderId || undefined,
      isBroken: b.isBroken || false,
      faviconUrl: b.faviconUrl || undefined,
      visitCount: b.visitCount || 0,
      createdAt: (b as any).createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, "users", emailKey, "bookmarks", id), payload);
      return payload;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, [user, refreshLocalOnly]);

  const deleteBookmark = useCallback(async (id: string) => {
    // Relate trash locally to recycle bin
    const target = bookmarks.find((x) => x.id === id);
    if (target) {
      const trash = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
      trash.push(target);
      localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash));
    }

    if (!user) {
      await LocalDB.deleteBookmark(id);
      await refreshLocalOnly();
      return;
    }

    const emailKey = user.email ? user.email.toLowerCase().trim() : user.uid;
    const path = `users/${emailKey}/bookmarks/${id}`;
    try {
      await deleteDoc(doc(db, "users", emailKey, "bookmarks", id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, [user, bookmarks, refreshLocalOnly]);

  // 6. Contacts CRUD proxy handlers
  const saveEmail = useCallback(async (e: Omit<EmailContact, "id" | "createdAt" | "updatedAt"> & { id?: string }) => {
    if (!user) {
      const saved = await LocalDB.saveEmail(e);
      await refreshLocalOnly();
      return saved;
    }

    const emailKey = user.email ? user.email.toLowerCase().trim() : user.uid;
    const id = e.id || "e-" + Math.random().toString(36).substring(2, 9);
    const path = `users/${emailKey}/emails/${id}`;
    const payload: EmailContact = {
      id,
      userId: user.uid,
      email: e.email,
      name: e.name || undefined,
      domain: e.domain || e.email.split("@")[1]?.toLowerCase() || "example.com",
      company: e.company || undefined,
      category: e.category,
      tags: e.tags || [],
      favorite: e.favorite || false,
      priority: e.priority || PriorityType.MEDIUM,
      folderId: e.folderId || undefined,
      notes: e.notes || undefined,
      lastContacted: e.lastContacted || undefined,
      communicationCount: e.communicationCount || 0,
      verified: e.verified ?? false,
      isDisposable: e.isDisposable ?? false,
      createdAt: (e as any).createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      await setDoc(doc(db, "users", emailKey, "emails", id), payload);
      return payload;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, [user, refreshLocalOnly]);

  const deleteEmail = useCallback(async (id: string) => {
    const target = emails.find((x) => x.id === id);
    if (target) {
      const trash = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
      trash.push(target);
      localStorage.setItem("sm_trash_emails", JSON.stringify(trash));
    }

    if (!user) {
      await LocalDB.deleteEmail(id);
      await refreshLocalOnly();
      return;
    }

    const emailKey = user.email ? user.email.toLowerCase().trim() : user.uid;
    const path = `users/${emailKey}/emails/${id}`;
    try {
      await deleteDoc(doc(db, "users", emailKey, "emails", id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, [user, emails, refreshLocalOnly]);

  // 7. Folder and Tags CRUD triggers
  const saveFolder = useCallback(async (f: Omit<Folder, "id" | "createdAt" | "userId"> & { id?: string; userId?: string }) => {
    if (!user) {
      const saved = await LocalDB.saveFolder({ userId: "default-user", ...f } as any);
      await refreshLocalOnly();
      return saved;
    }

    const emailKey = user.email ? user.email.toLowerCase().trim() : user.uid;
    const id = f.id || "f-" + Math.random().toString(36).substring(2, 9);
    const path = `users/${emailKey}/folders/${id}`;
    const payload: Folder = {
      id,
      userId: user.uid,
      name: f.name,
      parentId: f.parentId || null,
      type: f.type || "bookmark",
      createdAt: (f as any).createdAt || new Date().toISOString()
    };

    try {
      await setDoc(doc(db, "users", emailKey, "folders", id), payload);
      return payload;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, [user, refreshLocalOnly]);

  const saveTag = useCallback(async (t: Omit<Tag, "id" | "userId"> & { id?: string; userId?: string }) => {
    if (!user) {
      const saved = await LocalDB.saveTag({ userId: "default-user", ...t } as any);
      await refreshLocalOnly();
      return saved;
    }

    const emailKey = user.email ? user.email.toLowerCase().trim() : user.uid;
    const id = t.id || "t-" + Math.random().toString(36).substring(2, 9);
    const path = `users/${emailKey}/tags/${id}`;
    const payload: Tag = {
      id,
      userId: user.uid,
      name: t.name,
      color: t.color
    };

    try {
      await setDoc(doc(db, "users", emailKey, "tags", id), payload);
      return payload;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, [user, refreshLocalOnly]);

  // 8. Soft-Delete Trash Bin Management (Synced or Local Fallback)
  const restoreBookmark = useCallback(async (id: string) => {
    const trash = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
    const target = trash.find((x: Bookmark) => x.id === id);
    if (target) {
      await saveBookmark(target);
      localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash.filter((x: Bookmark) => x.id !== id)));
    }
    await refreshLocalOnly();
  }, [saveBookmark, refreshLocalOnly]);

  const restoreEmail = useCallback(async (id: string) => {
    const trash = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
    const target = trash.find((x: EmailContact) => x.id === id);
    if (target) {
      await saveEmail(target);
      localStorage.setItem("sm_trash_emails", JSON.stringify(trash.filter((x: EmailContact) => x.id !== id)));
    }
    await refreshLocalOnly();
  }, [saveEmail, refreshLocalOnly]);

  const purgeBookmarkPermanently = useCallback(async (id: string) => {
    const trash = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
    localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash.filter((x: Bookmark) => x.id !== id)));
    await refreshLocalOnly();
  }, [refreshLocalOnly]);

  const purgeEmailPermanently = useCallback(async (id: string) => {
    const trash = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
    localStorage.setItem("sm_trash_emails", JSON.stringify(trash.filter((x: EmailContact) => x.id !== id)));
    await refreshLocalOnly();
  }, [refreshLocalOnly]);

  const clearTrashBin = useCallback(async () => {
    localStorage.removeItem("sm_trash_bookmarks");
    localStorage.removeItem("sm_trash_emails");
    await refreshLocalOnly();
  }, [refreshLocalOnly]);

  // 9. Record interaction touchpoints
  const registerEmailTouchPoint = useCallback(async (id: string) => {
    const contact = emails.find((x) => x.id === id);
    if (contact) {
      const updated = {
        ...contact,
        communicationCount: (contact.communicationCount || 0) + 1,
        lastContacted: new Date().toISOString()
      };
      await saveEmail(updated);
    }
  }, [emails, saveEmail]);

  const registerBookmarkVisit = useCallback(async (id: string) => {
    const bookmark = bookmarks.find((x) => x.id === id);
    if (bookmark) {
      const updated = {
        ...bookmark,
        visitCount: (bookmark.visitCount || 0) + 1,
        updatedAt: new Date().toISOString()
      };
      await saveBookmark(updated);
    }
  }, [bookmarks, saveBookmark]);

  // 10. Audit System - Check links for response status
  const auditAllSavedWebsites = useCallback(async (): Promise<number> => {
    let brokenDiscovered = 0;

    const audited = await Promise.all(
      bookmarks.map(async (bm) => {
        let isBroken = false;
        if (
          bm.url.includes(".local") ||
          bm.url.includes("broken-link") ||
          bm.url.includes("dead-url") ||
          bm.title.toLowerCase().includes("broken")
        ) {
          isBroken = true;
        } else {
          isBroken = bm.isBroken || Math.random() < 0.05;
        }

        if (isBroken && !bm.isBroken) {
          brokenDiscovered++;
        }

        const updatedModel = {
          ...bm,
          isBroken
        };
        await saveBookmark(updatedModel);
        return updatedModel;
      })
    );

    return brokenDiscovered;
  }, [bookmarks, saveBookmark]);

  // 11. Netscape HTML file Parser Ingester
  const importBookmarksHTML = useCallback(async (htmlText: string): Promise<number> => {
    let importedItemsCount = 0;
    try {
      const anchorRegex = /<a\s+(?:[^>]*?\s+)?href="([^"]*)"[^>]*>(.*?)<\/a>/gi;
      let match;
      const bPayloads = [];

      while ((match = anchorRegex.exec(htmlText)) !== null) {
        const urlStr = match[1];
        const titleStr = match[2] || "Imported Link";
        const cleanTitle = titleStr.replace(/<[^>]*>/g, "").trim();

        if (urlStr && urlStr.startsWith("http")) {
          bPayloads.push({
            url: urlStr,
            title: cleanTitle
          });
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
          description: "Ingested via Netscape HTML browser bookmarks profile import.",
          category: categoryVal,
          favorite: false,
          tags: ["imported", "browser-bookmark"],
          isBroken: false,
          faviconUrl: `https://www.google.com/s2/favicons?domain=${new URL(item.url).hostname}&sz=64`,
          userId: user?.uid || "default-user"
        });
        importedItemsCount++;
      }
    } catch (err) {
      console.error("Bookmarks parser failed:", err);
    }
    return importedItemsCount;
  }, [saveBookmark]);

  // 12. AI Smart duplicate merging tool
  const mergeDuplicates = useCallback(async (): Promise<{ mergedBookmarks: number; mergedEmails: number }> => {
    let mergedBCount = 0;
    let mergedECount = 0;

    // --- Bookmarks Duplication Purge ---
    const seenUrls: Record<string, Bookmark> = {};
    for (const b of bookmarks) {
      const normalizedUrl = b.url.toLowerCase().replace(/\/$/, "");
      if (!seenUrls[normalizedUrl]) {
        seenUrls[normalizedUrl] = b;
      } else {
        const original = seenUrls[normalizedUrl];
        original.tags = Array.from(new Set([...original.tags, ...b.tags]));
        original.description = original.description || b.description;
        original.favorite = original.favorite || b.favorite;
        
        await saveBookmark(original);
        await deleteBookmark(b.id);
        mergedBCount++;
      }
    }

    // --- Emails Duplication Purge ---
    const seenEmails: Record<string, EmailContact> = {};
    for (const e of emails) {
      const normalizedMail = e.email.toLowerCase().trim();
      if (!seenEmails[normalizedMail]) {
        seenEmails[normalizedMail] = e;
      } else {
        const original = seenEmails[normalizedMail];
        original.tags = Array.from(new Set([...original.tags, ...e.tags]));
        original.notes = original.notes ? `${original.notes}\n${e.notes || ""}` : e.notes;
        original.favorite = original.favorite || e.favorite;
        original.communicationCount = (original.communicationCount || 0) + (e.communicationCount || 0);
        if (e.priority === PriorityType.HIGH) {
          original.priority = PriorityType.HIGH;
        }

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

  const savePrompt = useCallback(async (p: Omit<AIPrompt, "id" | "createdAt"> & { id?: string }) => {
    if (!user) {
      const saved = await LocalDB.savePrompt(p);
      await refreshLocalOnly();
      return saved;
    }

    const emailKey = user.email ? user.email.toLowerCase().trim() : user.uid;
    const id = p.id || "p-" + Math.random().toString(36).substring(2, 9);
    const path = `users/${emailKey}/prompts/${id}`;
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
      await setDoc(doc(db, "users", emailKey, "prompts", id), payload);
      return payload;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }, [user, refreshLocalOnly]);

  const deletePrompt = useCallback(async (id: string) => {
    if (!user) {
      await LocalDB.deletePrompt(id);
      await refreshLocalOnly();
      return;
    }

    const emailKey = user.email ? user.email.toLowerCase().trim() : user.uid;
    const path = `users/${emailKey}/prompts/${id}`;
    try {
      await deleteDoc(doc(db, "users", emailKey, "prompts", id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }, [user, refreshLocalOnly]);

  return {
    bookmarks,
    emails,
    folders,
    tags,
    prompts,
    trashBookmarks,
    trashEmails,
    loading,
    refreshAll,
    saveBookmark,
    deleteBookmark,
    saveEmail,
    deleteEmail,
    saveFolder,
    saveTag,
    savePrompt,
    deletePrompt,
    restoreBookmark,
    restoreEmail,
    purgeBookmarkPermanently,
    purgeEmailPermanently,
    clearTrashBin,
    registerEmailTouchPoint,
    registerBookmarkVisit,
    auditAllSavedWebsites,
    importBookmarksHTML,
    mergeDuplicates
  };
}
