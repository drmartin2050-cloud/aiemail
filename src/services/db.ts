/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Bookmark, EmailContact, Folder, Tag, ChatMessage, CategoryType, PriorityType, AIPrompt } from "../types";

export class LocalDB {
  static getPrompts(): Promise<AIPrompt[]> {
    return new Promise((resolve) => {
      const data = localStorage.getItem("sm_ai_prompts");
      if (!data) {
        const seedP: AIPrompt[] = [
          {
            id: "seed-p-1",
            titleAr: "هندسة الأكواد التفاعلية وكتابة تطبيقات ريأكت",
            titleEn: "Advanced React & Tailwind Component Architect",
            categoryAr: "تطوير الويب",
            categoryEn: "Web Development",
            targetProvider: "gemini",
            promptText: "Act as an expert frontend engineer. Refactor the following React component code to make it highly modular, type-safe in TypeScript, styled with Tailwind CSS, and optimized to prevent redundant re-renders. Exclude third-party icon libraries other than lucide-react. Detail each chunk clearly.",
            createdAt: new Date().toISOString()
          },
          {
            id: "seed-p-2",
            titleAr: "تلخيص وتحليل مستندات البيانات الكبيرة فائقة السرعة",
            titleEn: "Ultra-Fast Document Analytics Summarizer",
            categoryAr: "تحليل البيانات",
            categoryEn: "Data Analytics",
            targetProvider: "groq",
            promptText: "Analyze the attached content for critical business objectives, key technical metrics, risks, and recommended actions. Formulate the response as a clean, markdown-formatted table with clear, high-density professional insights suited for executive reporting.",
            createdAt: new Date().toISOString()
          },
          {
            id: "seed-p-3",
            titleAr: "صياغة المبيعات والمحتوى التسويقي المقنع",
            titleEn: "High-Conversion SaaS Copywriter",
            categoryAr: "التسويق والكتابة",
            categoryEn: "Marketing & Copywriting",
            targetProvider: "chatgpt",
            promptText: "Draft highly compelling email copy targeting technical founders. The tone should be authoritative yet accessible. Frame our value proposition clearly around saving active development overhead and managing multi-user session tokens securely. Include 3 subject line options.",
            createdAt: new Date().toISOString()
          },
          {
            id: "seed-p-4",
            titleAr: "توليد نصوص وحوارات سيناريوهات الدعم الفني",
            titleEn: "Technical Support Response Automated Agent",
            categoryAr: "خدمة العملاء",
            categoryEn: "Customer Support",
            targetProvider: "openai",
            promptText: "Write a polite, structured, and technically accurate customer response template explaining domain token mismatches, recommending steps for clearing LocalStorage cookies and refreshing active dev-server configurations with a warm, expert tone.",
            createdAt: new Date().toISOString()
          }
        ];
        localStorage.setItem("sm_ai_prompts", JSON.stringify(seedP));
        resolve(seedP);
      } else {
        resolve(JSON.parse(data));
      }
    });
  }

  static async savePrompt(p: Omit<AIPrompt, "id" | "createdAt"> & { id?: string }): Promise<AIPrompt> {
    const list = await this.getPrompts();
    const id = p.id || "p-" + Math.random().toString(36).substring(2, 9);
    const existing = list.find(x => x.id === id);

    const fresh: AIPrompt = {
      ...existing,
      ...p,
      id,
      createdAt: existing?.createdAt || new Date().toISOString()
    } as AIPrompt;

    if (existing) {
      const idx = list.findIndex(x => x.id === id);
      list[idx] = fresh;
    } else {
      list.push(fresh);
    }

    localStorage.setItem("sm_ai_prompts", JSON.stringify(list));
    return fresh;
  }

  static async deletePrompt(id: string): Promise<void> {
    const list = await this.getPrompts();
    const filtered = list.filter(x => x.id !== id);
    localStorage.setItem("sm_ai_prompts", JSON.stringify(filtered));
  }

  static getBookmarks(): Promise<Bookmark[]> {
    return new Promise((resolve) => {
      const data = localStorage.getItem("sm_bookmarks");
      if (!data) {
        const seedB: Bookmark[] = [
          {
            id: "seed-b-1",
            userId: "default-user",
            url: "https://ai.google.dev/gemini-api/docs",
            title: "Google Gemini Developer Portal",
            description: "Learn how to build AI-powered fullstack apps using high-efficiency model prompt architectures.",
            category: CategoryType.TECH,
            tags: ["ai", "gemini", "learning"],
            favorite: true,
            isBroken: false,
            faviconUrl: "https://www.google.com/s2/favicons?domain=google.dev&sz=128",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          {
            id: "seed-b-2",
            userId: "default-user",
            url: "https://tailwindcss.com",
            title: "Tailwind CSS Documentation",
            description: "High performance responsive CSS utility classes engine reference manual.",
            category: CategoryType.STUDY,
            tags: ["css", "styling", "web"],
            favorite: false,
            isBroken: false,
            faviconUrl: "https://www.google.com/s2/favicons?domain=tailwindcss.com&sz=128",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          {
            id: "seed-b-3",
            userId: "default-user",
            url: "https://broken-link-example-dead.local",
            title: "Simulated Broken Web Link",
            description: "A dead link created to demonstrate Gemini's smart health diagnostic warning flags.",
            category: CategoryType.OTHER,
            tags: ["broken", "temporary"],
            favorite: false,
            isBroken: true,
            faviconUrl: "https://www.google.com/s2/favicons?domain=google.com&sz=128",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }
        ];
        localStorage.setItem("sm_bookmarks", JSON.stringify(seedB));
        resolve(seedB);
      } else {
        resolve(JSON.parse(data));
      }
    });
  }

  static getEmails(): Promise<EmailContact[]> {
    return new Promise((resolve) => {
      const data = localStorage.getItem("sm_emails");
      if (!data) {
        const seedE: EmailContact[] = [
          {
            id: "seed-e-1",
            userId: "default-user",
            email: "sundar@google.com",
            name: "Sundar Pichai",
            domain: "google.com",
            company: "Google LLC",
            category: CategoryType.WORK,
            tags: ["corporate", "vip", "tech"],
            favorite: true,
            priority: PriorityType.HIGH,
            notes: "Chief Executive Officer coordinates. Lead coordinator for Gemini innovation project vectors.",
            communicationCount: 1,
            lastContacted: new Date().toISOString(),
            verified: true,
            isDisposable: false,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          },
          {
            id: "seed-e-2",
            userId: "default-user",
            email: "temp-spam-box@yopmail.com",
            name: "Disposable Account Block",
            domain: "yopmail.com",
            company: "YopMail Spam",
            category: CategoryType.OTHER,
            tags: ["blocked", "spam"],
            favorite: false,
            priority: PriorityType.LOW,
            notes: "An unsafe throwaway email created to demonstrate Gemini's suspicious account threat filters.",
            communicationCount: 0,
            verified: false,
            isDisposable: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          }
        ];
        localStorage.setItem("sm_emails", JSON.stringify(seedE));
        resolve(seedE);
      } else {
        resolve(JSON.parse(data));
      }
    });
  }

  static getFolders(): Promise<Folder[]> {
    return new Promise((resolve) => {
      const data = localStorage.getItem("sm_folders");
      if (!data) {
        const seedF: Folder[] = [
          { id: "folder-1", userId: "default-user", name: "المشاريع التقنية (Tech Projects)", parentId: null, type: "bookmark", createdAt: new Date().toISOString() },
          { id: "folder-2", userId: "default-user", name: "جهات اتصال العمل (Work Contacts)", parentId: null, type: "email", createdAt: new Date().toISOString() }
        ];
        localStorage.setItem("sm_folders", JSON.stringify(seedF));
        resolve(seedF);
      } else {
        resolve(JSON.parse(data));
      }
    });
  }

  static getTags(): Promise<Tag[]> {
    return new Promise((resolve) => {
      const data = localStorage.getItem("sm_tags");
      if (!data) {
        const seedT: Tag[] = [
          { id: "tag-1", userId: "default-user", name: "ai", color: "bg-indigo-500 text-white" },
          { id: "tag-2", userId: "default-user", name: "vip", color: "bg-rose-500 text-white" },
          { id: "tag-3", userId: "default-user", name: "learning", color: "bg-emerald-500 text-white" }
        ];
        localStorage.setItem("sm_tags", JSON.stringify(seedT));
        resolve(seedT);
      } else {
        resolve(JSON.parse(data));
      }
    });
  }

  // --- SAVE MOTORS ---
  static async saveBookmark(b: Omit<Bookmark, "id" | "createdAt" | "updatedAt"> & { id?: string }): Promise<Bookmark> {
    const list = await this.getBookmarks();
    const id = b.id || "b-" + Math.random().toString(36).substring(2, 9);
    const existing = list.find(x => x.id === id);

    const fresh: Bookmark = {
      ...existing,
      ...b,
      id,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    } as Bookmark;

    if (existing) {
      const idx = list.findIndex(x => x.id === id);
      list[idx] = fresh;
    } else {
      list.push(fresh);
    }

    localStorage.setItem("sm_bookmarks", JSON.stringify(list));
    return fresh;
  }

  static async saveEmail(e: Omit<EmailContact, "id" | "createdAt" | "updatedAt"> & { id?: string }): Promise<EmailContact> {
    const list = await this.getEmails();
    const id = e.id || "e-" + Math.random().toString(36).substring(2, 9);
    const existing = list.find(x => x.id === id);

    const fresh: EmailContact = {
      ...existing,
      ...e,
      id,
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    } as EmailContact;

    if (existing) {
      const idx = list.findIndex(x => x.id === id);
      list[idx] = fresh;
    } else {
      list.push(fresh);
    }

    localStorage.setItem("sm_emails", JSON.stringify(list));
    return fresh;
  }

  static async saveFolder(f: Omit<Folder, "id" | "createdAt"> & { id?: string }): Promise<Folder> {
    const list = await this.getFolders();
    const id = f.id || "f-" + Math.random().toString(36).substring(2, 9);
    const fresh: Folder = { ...f, id, createdAt: new Date().toISOString() };
    list.push(fresh);
    localStorage.setItem("sm_folders", JSON.stringify(list));
    return fresh;
  }

  static async saveTag(t: Omit<Tag, "id"> & { id?: string }): Promise<Tag> {
    const list = await this.getTags();
    const id = t.id || "t-" + Math.random().toString(36).substring(2, 9);
    const fresh: Tag = { ...t, id };
    list.push(fresh);
    localStorage.setItem("sm_tags", JSON.stringify(list));
    return fresh;
  }

  // --- SOFT DELETE MECHANISMS ---
  static async deleteBookmark(id: string): Promise<void> {
    const list = await this.getBookmarks();
    const trash = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
    const target = list.find(x => x.id === id);
    if (target) {
      trash.push(target);
      localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash));
      localStorage.setItem("sm_bookmarks", JSON.stringify(list.filter(x => x.id !== id)));
    }
  }

  static async deleteEmail(id: string): Promise<void> {
    const list = await this.getEmails();
    const trash = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
    const target = list.find(x => x.id === id);
    if (target) {
      trash.push(target);
      localStorage.setItem("sm_trash_emails", JSON.stringify(trash));
      localStorage.setItem("sm_emails", JSON.stringify(list.filter(x => x.id !== id)));
    }
  }

  static async deleteFolder(id: string): Promise<void> {
    const list = await this.getFolders();
    localStorage.setItem("sm_folders", JSON.stringify(list.filter(x => x.id !== id)));
  }

  static async deleteTag(id: string): Promise<void> {
    const list = await this.getTags();
    localStorage.setItem("sm_tags", JSON.stringify(list.filter(x => x.id !== id)));
  }

  // --- RECONSTRUCTION RESTORE ---
  static async getTrash(): Promise<{ bookmarks: Bookmark[]; emails: EmailContact[] }> {
    const bookmarks = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
    const emails = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
    return { bookmarks, emails };
  }

  static async restoreBookmark(id: string): Promise<void> {
    const trash = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
    const list = await this.getBookmarks();
    const target = trash.find((x: Bookmark) => x.id === id);
    if (target) {
      list.push(target);
      localStorage.setItem("sm_bookmarks", JSON.stringify(list));
      localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash.filter((x: Bookmark) => x.id !== id)));
    }
  }

  static async restoreEmail(id: string): Promise<void> {
    const trash = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
    const list = await this.getEmails();
    const target = trash.find((x: EmailContact) => x.id === id);
    if (target) {
      list.push(target);
      localStorage.setItem("sm_emails", JSON.stringify(list));
      localStorage.setItem("sm_trash_emails", JSON.stringify(trash.filter((x: EmailContact) => x.id !== id)));
    }
  }

  static async permDeleteBookmark(id: string): Promise<void> {
    const trash = JSON.parse(localStorage.getItem("sm_trash_bookmarks") || "[]");
    localStorage.setItem("sm_trash_bookmarks", JSON.stringify(trash.filter((x: Bookmark) => x.id !== id)));
  }

  static async permDeleteEmail(id: string): Promise<void> {
    const trash = JSON.parse(localStorage.getItem("sm_trash_emails") || "[]");
    localStorage.setItem("sm_trash_emails", JSON.stringify(trash.filter((x: EmailContact) => x.id !== id)));
  }

  static async clearAllTrash(): Promise<void> {
    localStorage.removeItem("sm_trash_bookmarks");
    localStorage.removeItem("sm_trash_emails");
  }

  // --- CHAT LOG PERSISTENCE ---
  static getChatMessages(): Promise<ChatMessage[]> {
    return new Promise((resolve) => {
      const data = localStorage.getItem("sm_chat_logs");
      resolve(data ? JSON.parse(data) : []);
    });
  }

  static async addChatMessage(role: "user" | "assistant", content: string): Promise<ChatMessage> {
    const list = await this.getChatMessages();
    const fresh: ChatMessage = {
      id: "msg-" + Math.random().toString(36).substring(2, 9),
      role,
      content,
      createdAt: new Date().toISOString()
    };
    list.push(fresh);
    localStorage.setItem("sm_chat_logs", JSON.stringify(list));
    return fresh;
  }

  static async clearChatMessages(): Promise<void> {
    localStorage.removeItem("sm_chat_logs");
  }
}
