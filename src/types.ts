/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum CategoryType {
  WORK = "WORK",
  STUDY = "STUDY",
  TECH = "TECH",
  ENTERTAINMENT = "ENTERTAINMENT",
  OTHER = "OTHER"
}

export enum PriorityType {
  HIGH = "high",
  MEDIUM = "medium",
  LOW = "low"
}

export interface Bookmark {
  id: string;
  userId: string;
  url: string;
  title: string;
  description: string;
  category: CategoryType;
  tags: string[];
  favorite: boolean;
  folderId?: string;
  isBroken?: boolean;
  faviconUrl?: string;
  visitCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EmailContact {
  id: string;
  userId: string;
  email: string;
  name?: string;
  domain: string;
  company?: string;
  category: CategoryType;
  tags: string[];
  favorite: boolean;
  priority: PriorityType;
  folderId?: string;
  notes?: string;
  lastContacted?: string;
  communicationCount: number;
  verified: boolean;
  isDisposable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Folder {
  id: string;
  userId: string;
  name: string;
  parentId: string | null;
  type: "bookmark" | "email" | "all";
  createdAt: string;
}

export interface Tag {
  id: string;
  userId: string;
  name: string;
  color: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface AIPrompt {
  id: string;
  titleAr: string;
  titleEn: string;
  promptText: string;
  targetProvider: string; // 'groq' | 'chatgpt' | 'openai' | 'claude' etc.
  categoryAr: string;
  categoryEn: string;
  createdAt: string;
}

export type ApiTokenProvider =
  | "groq"
  | "openrouter"
  | "huggingface"
  | "github"
  | "cerebras"
  | "sambanova"
  | "mistral"
  | "together"
  | "deepseek"
  | "cohere"
  | "openai"
  | "anthropic"
  | "firebase"
  | "supabase"
  | "custom";

export type ApiTokenEnvironment = "production" | "development" | "testing";

export interface ApiToken {
  id: string;
  userId: string;
  name: string;
  provider: ApiTokenProvider;
  tokenValue: string;
  baseUrl?: string;
  model?: string;
  environment: ApiTokenEnvironment;
  notes?: string;
  isActive: boolean;
  favorite: boolean;
  lastVerifiedAt?: string;
  verifiedStatus?: "valid" | "invalid" | "untested";
  verifiedDetail?: string;
  createdAt: string;
  updatedAt: string;
}
