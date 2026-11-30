export type UserRole = "USER" | "ADMIN";

export interface StoredUser {
  id: number;
  openId: string;
  email: string;
  passwordHash: string;
  name: string;
  loginMethod: string;
  role: UserRole;
  createdAt: string;
  updatedAt: string;
  lastSignedIn: string;
}

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  role: UserRole;
}

export interface Item {
  id: number;
  userId: number;
  name: string;
  category: string;
  salesLocation: string | null;
  price: number | null;
  maker: string | null;
  memo: string | null;
  photoUrls: string[];
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UsageLog {
  id: number;
  itemId: number;
  userId: number;
  usageScene: string | null;
  usedAt: string;
  createdAt: string;
}

export interface CategoryCount {
  category: string;
  count: number;
}

export interface StoreData {
  version: 1;
  nextUserId: number;
  nextItemId: number;
  nextUsageLogId: number;
  users: StoredUser[];
  items: Item[];
  usageLogs: UsageLog[];
}

export type SortOption = "newest" | "oldest" | "usage_desc" | "price_desc" | "price_asc";

export interface ItemCreateInput {
  name: string;
  category: string;
  salesLocation?: string | null;
  price?: number | null;
  maker?: string | null;
  memo?: string | null;
  photoUrls?: string[];
}

export interface ItemUpdateInput {
  name: string;
  category: string;
  salesLocation?: string | null;
  price?: number | null;
  maker?: string | null;
  memo?: string | null;
  photoUrls?: string[];
}

export interface UsageLogCreateInput {
  itemId: number;
  usageScene?: string | null;
}

export class AppError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(message, 400);
    this.name = "BadRequestError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "ログインが必要です") {
    super(message, 401);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "不正なリクエストです") {
    super(message, 403);
    this.name = "ForbiddenError";
  }
}

export class NotFoundError extends AppError {
  constructor(message = "対象のデータが見つかりません") {
    super(message, 404);
    this.name = "NotFoundError";
  }
}

export class DuplicateEmailError extends AppError {
  constructor(message = "このメールアドレスは既に登録されています。") {
    super(message, 409);
    this.name = "DuplicateEmailError";
  }
}
