import { randomUUID } from "node:crypto";
import { hashPassword, verifyPassword } from "./crypto";
import { DEFAULT_CATEGORIES, SEED_ITEMS } from "./seed-items";
import { deleteImageByPhotoUrl, mutateStore, readRawStore } from "./storage";
import {
  BadRequestError,
  type CategoryCount,
  DuplicateEmailError,
  type Item,
  type ItemCreateInput,
  type ItemUpdateInput,
  NotFoundError,
  type SessionUser,
  type SortOption,
  type StoreData,
  type StoredUser,
  type UsageLog,
  type UsageLogCreateInput,
} from "./types";

const MAX_QUERY_LIMIT = 100;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeBlankToNull(value: string | undefined | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function createInitialStore(): StoreData {
  const now = new Date().toISOString();
  const demoUser: StoredUser = {
    id: 1,
    openId: `local-${randomUUID()}`,
    email: "demo@example.com",
    passwordHash: hashPassword("password123"),
    name: "デモユーザー",
    loginMethod: "local",
    role: "USER",
    createdAt: now,
    updatedAt: now,
    lastSignedIn: now,
  };

  const seededItems: Item[] = SEED_ITEMS.map((seed, index) => ({
    id: index + 1,
    userId: demoUser.id,
    name: seed.name,
    category: seed.category,
    salesLocation: seed.salesLocation,
    price: seed.price,
    maker: seed.maker,
    memo: seed.memo,
    photoUrls: [],
    usageCount: 0,
    createdAt: seed.createdAt,
    updatedAt: now,
  }));

  return {
    version: 1,
    nextUserId: 2,
    nextItemId: seededItems.length + 1,
    nextUsageLogId: 1,
    users: [demoUser],
    items: seededItems,
    usageLogs: [],
  };
}

function toSessionUser(user: StoredUser): SessionUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export async function registerUser(params: {
  name: string;
  email: string;
  password: string;
}): Promise<SessionUser> {
  const rawName = params.name ?? "";
  const rawEmail = params.email ?? "";
  const rawPassword = params.password ?? "";

  const name = rawName.trim();
  if (name.length === 0 || name.length > 100) {
    throw new BadRequestError("表示名は1〜100文字で入力してください");
  }

  const normalizedEmail = rawEmail.trim().toLowerCase();
  if (
    normalizedEmail.length === 0 ||
    normalizedEmail.length > 100 ||
    !EMAIL_REGEX.test(normalizedEmail)
  ) {
    throw new BadRequestError("正しいメールアドレス形式で入力してください");
  }

  if (rawPassword.length < 8 || rawPassword.length > 128) {
    throw new BadRequestError("パスワードは8文字以上128文字以内で入力してください");
  }

  return mutateStore(createInitialStore, (store) => {
    const exists = store.users.some(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (exists) {
      throw new DuplicateEmailError("このメールアドレスは既に登録されています。");
    }

    const now = new Date().toISOString();
    const user: StoredUser = {
      id: store.nextUserId++,
      openId: `local-${randomUUID()}`,
      email: normalizedEmail,
      passwordHash: hashPassword(rawPassword),
      name,
      loginMethod: "local",
      role: "USER",
      createdAt: now,
      updatedAt: now,
      lastSignedIn: now,
    };

    store.users.push(user);
    return toSessionUser(user);
  });
}

export async function authenticateUser(
  email: string,
  password: string
): Promise<SessionUser | null> {
  const normalizedEmail = (email ?? "").trim().toLowerCase();
  if (!normalizedEmail || !password) return null;

  return mutateStore(createInitialStore, (store) => {
    const user = store.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return null;
    }
    user.lastSignedIn = new Date().toISOString();
    return toSessionUser(user);
  });
}

export async function getUserById(userId: number): Promise<SessionUser | null> {
  const store = await readRawStore(createInitialStore);
  const user = store.users.find((u) => u.id === userId);
  return user ? toSessionUser(user) : null;
}

function sortItems(items: Item[], sort: SortOption = "newest"): Item[] {
  const copy = [...items];
  switch (sort) {
    case "oldest":
      return copy.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() || a.id - b.id
      );
    case "usage_desc":
      return copy.sort(
        (a, b) =>
          b.usageCount - a.usageCount ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    case "price_desc":
      return copy.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    case "price_asc":
      return copy.sort(
        (a, b) =>
          (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER)
      );
    case "newest":
    default:
      return copy.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || b.id - a.id
      );
  }
}

export async function listUserItems(
  userId: number,
  options?: {
    category?: string | null;
    query?: string | null;
    sort?: SortOption;
  }
): Promise<Item[]> {
  const store = await readRawStore(createInitialStore);
  let filtered = store.items.filter((item) => item.userId === userId);

  if (options?.category && options.category !== "all") {
    filtered = filtered.filter((item) => item.category === options.category);
  }

  const q = options?.query?.trim().toLowerCase();
  if (q) {
    filtered = filtered.filter((item) =>
      [item.name, item.category, item.salesLocation, item.maker, item.memo]
        .filter(Boolean)
        .some((field) => field!.toLowerCase().includes(q))
    );
  }

  return sortItems(filtered, options?.sort ?? "newest");
}

export async function getUserCategories(userId: number): Promise<string[]> {
  const store = await readRawStore(createInitialStore);
  const categories = new Set<string>();
  for (const item of store.items) {
    if (item.userId === userId && item.category.trim()) {
      categories.add(item.category);
    }
  }
  return [...categories].sort((a, b) => a.localeCompare(b, "ja"));
}

export async function getAvailableCategories(
  userId: number,
  currentCategory?: string | null
): Promise<string[]> {
  const userCategories = await getUserCategories(userId);
  const merged = new Set<string>(DEFAULT_CATEGORIES);
  for (const cat of userCategories) merged.add(cat);
  if (currentCategory && currentCategory.trim()) {
    merged.add(currentCategory.trim());
  }
  return [...merged];
}

export async function getUserItemById(
  userId: number,
  itemId: number
): Promise<Item | null> {
  const store = await readRawStore(createInitialStore);
  return store.items.find((i) => i.id === itemId && i.userId === userId) ?? null;
}

function validateItemFields(input: ItemCreateInput | ItemUpdateInput) {
  const name = (input.name ?? "").trim();
  if (!name) {
    throw new BadRequestError("名前は必須です");
  }
  if (name.length > 255) {
    throw new BadRequestError("名前は255文字以内で入力してください");
  }

  const category = (input.category ?? "").trim();
  if (!category) {
    throw new BadRequestError("カテゴリは必須です");
  }
  if (category.length > 100) {
    throw new BadRequestError("カテゴリは100文字以内で入力してください");
  }

  const salesLocation = normalizeBlankToNull(input.salesLocation);
  if (salesLocation && salesLocation.length > 100) {
    throw new BadRequestError("販売地は100文字以内で入力してください");
  }

  let price: number | null = null;
  if (input.price !== undefined && input.price !== null) {
    if (
      typeof input.price !== "number" ||
      !Number.isInteger(input.price) ||
      input.price < 0
    ) {
      throw new BadRequestError("値段は0以上の整数で入力してください");
    }
    price = input.price;
  }

  const maker = normalizeBlankToNull(input.maker);
  if (maker && maker.length > 255) {
    throw new BadRequestError("窯元は255文字以内で入力してください");
  }

  const memo = normalizeBlankToNull(input.memo);
  if (memo && memo.length > 5000) {
    throw new BadRequestError("メモは5000文字以内で入力してください");
  }

  let photoUrls: string[] | undefined;
  if (input.photoUrls !== undefined) {
    if (!Array.isArray(input.photoUrls)) {
      throw new BadRequestError("photoUrlsの形式が不正です");
    }
    photoUrls = input.photoUrls
      .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
      .map((u) => u.trim());
  }

  return { name, category, salesLocation, price, maker, memo, photoUrls };
}

export async function createItem(
  userId: number,
  input: ItemCreateInput
): Promise<Item> {
  const validated = validateItemFields(input);

  return mutateStore(createInitialStore, (store) => {
    const now = new Date().toISOString();
    const item: Item = {
      id: store.nextItemId++,
      userId,
      name: validated.name,
      category: validated.category,
      salesLocation: validated.salesLocation,
      price: validated.price,
      maker: validated.maker,
      memo: validated.memo,
      photoUrls: validated.photoUrls ?? [],
      usageCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    store.items.push(item);
    return item;
  });
}

export async function updateItem(
  userId: number,
  itemId: number,
  input: ItemUpdateInput
): Promise<Item> {
  const validated = validateItemFields(input);
  let removedPhotos: string[] = [];

  const updatedItem = await mutateStore(createInitialStore, (store) => {
    const item = store.items.find((i) => i.id === itemId && i.userId === userId);
    if (!item) {
      throw new NotFoundError(`アイテムが見つかりません: ${itemId}`);
    }

    item.name = validated.name;
    item.category = validated.category;
    item.salesLocation = validated.salesLocation;
    item.price = validated.price;
    item.maker = validated.maker;
    item.memo = validated.memo;

    if (validated.photoUrls !== undefined) {
      const nextSet = new Set(validated.photoUrls);
      removedPhotos = item.photoUrls.filter((oldUrl) => !nextSet.has(oldUrl));
      item.photoUrls = validated.photoUrls;
    }

    item.updatedAt = new Date().toISOString();
    return { ...item };
  });

  await Promise.allSettled(
    removedPhotos.map((photoUrl) => deleteImageByPhotoUrl(photoUrl))
  );

  return updatedItem;
}

export async function deleteItem(userId: number, itemId: number): Promise<void> {
  let photosToDelete: string[] = [];

  await mutateStore(createInitialStore, (store) => {
    const idx = store.items.findIndex(
      (i) => i.id === itemId && i.userId === userId
    );
    if (idx === -1) {
      throw new NotFoundError(`アイテムが見つかりません: ${itemId}`);
    }

    photosToDelete = [...store.items[idx].photoUrls];
    store.items.splice(idx, 1);
    store.usageLogs = store.usageLogs.filter((log) => log.itemId !== itemId);
  });

  await Promise.allSettled(
    photosToDelete.map((photoUrl) => deleteImageByPhotoUrl(photoUrl))
  );
}

export async function importSeedItemsForUser(userId: number): Promise<number> {
  return mutateStore(createInitialStore, (store) => {
    const now = new Date().toISOString();
    let count = 0;
    for (const seed of SEED_ITEMS) {
      store.items.push({
        id: store.nextItemId++,
        userId,
        name: seed.name,
        category: seed.category,
        salesLocation: seed.salesLocation,
        price: seed.price,
        maker: seed.maker,
        memo: seed.memo,
        photoUrls: [],
        usageCount: 0,
        createdAt: seed.createdAt,
        updatedAt: now,
      });
      count++;
    }
    return count;
  });
}

export async function listItemUsageLogs(
  userId: number,
  itemId: number
): Promise<UsageLog[]> {
  const store = await readRawStore(createInitialStore);
  const exists = store.items.some((i) => i.id === itemId && i.userId === userId);
  if (!exists) {
    throw new NotFoundError(`アイテムが見つかりません: ${itemId}`);
  }
  return store.usageLogs
    .filter((log) => log.itemId === itemId && log.userId === userId)
    .sort(
      (a, b) =>
        new Date(b.usedAt).getTime() - new Date(a.usedAt).getTime() || b.id - a.id
    );
}

export async function createUsageLog(
  userId: number,
  input: UsageLogCreateInput
): Promise<UsageLog> {
  if (typeof input.itemId !== "number" || !Number.isInteger(input.itemId)) {
    throw new BadRequestError("アイテムIDは必須です");
  }

  const scene = normalizeBlankToNull(input.usageScene);
  if (scene && scene.length > 100) {
    throw new BadRequestError("使用シーンは100文字以内で入力してください");
  }

  return mutateStore(createInitialStore, (store) => {
    const item = store.items.find(
      (i) => i.id === input.itemId && i.userId === userId
    );
    if (!item) {
      throw new NotFoundError(`アイテムが見つかりません: ${input.itemId}`);
    }

    const now = new Date().toISOString();
    item.usageCount = (item.usageCount ?? 0) + 1;
    item.updatedAt = now;

    const log: UsageLog = {
      id: store.nextUsageLogId++,
      itemId: item.id,
      userId,
      usageScene: scene,
      usedAt: now,
      createdAt: now,
    };
    store.usageLogs.push(log);
    return log;
  });
}

function validateLimit(limit: number): number {
  if (!Number.isInteger(limit) || limit <= 0) {
    throw new BadRequestError("limitは1以上の整数で指定してください");
  }
  return Math.min(limit, MAX_QUERY_LIMIT);
}

export async function getRecentItems(
  userId: number,
  limit = 20
): Promise<Item[]> {
  const safeLimit = validateLimit(limit);
  const items = await listUserItems(userId, { sort: "newest" });
  return items.slice(0, safeLimit);
}

export async function getPopularCategories(
  userId: number,
  limit = 10
): Promise<CategoryCount[]> {
  const safeLimit = validateLimit(limit);
  const store = await readRawStore(createInitialStore);
  const counts = new Map<string, number>();

  for (const item of store.items) {
    if (item.userId === userId) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category, "ja"))
    .slice(0, safeLimit);
}

export async function getLongUnusedItems(
  userId: number,
  limit = 8
): Promise<Item[]> {
  const safeLimit = validateLimit(limit);
  const store = await readRawStore(createInitialStore);
  const lastUsedByItem = new Map<number, number>();

  for (const log of store.usageLogs) {
    if (log.userId === userId) {
      const ts = new Date(log.usedAt).getTime();
      const prev = lastUsedByItem.get(log.itemId) ?? 0;
      if (ts > prev) lastUsedByItem.set(log.itemId, ts);
    }
  }

  return store.items
    .filter((item) => item.userId === userId)
    .sort((a, b) => {
      const aLast = lastUsedByItem.get(a.id) ?? 0;
      const bLast = lastUsedByItem.get(b.id) ?? 0;
      if (aLast !== bLast) return aLast - bLast; // never used (0) or oldest used first
      return a.usageCount - b.usageCount;
    })
    .slice(0, safeLimit);
}
