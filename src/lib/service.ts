import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { hashPassword, verifyPassword } from "./crypto";
import {
  appendNotionUsageLog,
  archiveNotionItem,
  createNotionItem,
  getNotionSchemaCategories,
  isNotionConfigured,
  listNotionItemsWithLogs,
  updateNotionItem,
} from "./notion";
import { DEFAULT_CATEGORIES, SEED_ITEMS } from "./seed-items";
import { deleteImageByPhotoUrl, mutateStore, readRawStore } from "./storage";
import {
  BadRequestError,
  type CategoryCount,
  DuplicateEmailError,
  ForbiddenError,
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
const NOTION_OWNER_USER_ID = 1;

function normalizeBlankToNull(value: string | undefined | null): string | null {
  if (value === undefined || value === null) return null;
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function safeEqualStrings(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a, "utf8").digest();
  const hb = createHash("sha256").update(b, "utf8").digest();
  return timingSafeEqual(ha, hb);
}

function getNotionOwnerUser(): SessionUser {
  const email =
    (process.env.APP_LOGIN_EMAIL || "demo@example.com").trim().toLowerCase();
  const name = (process.env.APP_OWNER_NAME || "オーナー").trim();
  return {
    id: NOTION_OWNER_USER_ID,
    email,
    name,
    role: "ADMIN",
  };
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
    id: String(index + 1),
    userId: demoUser.id,
    name: seed.name,
    category: seed.category,
    tags: [seed.category],
    salesLocation: seed.salesLocation,
    price: seed.price,
    maker: seed.maker,
    purchaseDate: null,
    isSelectShop: false,
    giftInfo: null,
    relatedUrl: null,
    notionUrl: null,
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
  if (isNotionConfigured()) {
    throw new ForbiddenError(
      "Notion連携モードでは新規アカウント登録は無効です。オーナーアカウントでログインしてください。"
    );
  }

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
    throw new BadRequestError(
      "パスワードは8文字以上128文字以内で入力してください"
    );
  }

  return mutateStore(createInitialStore, (store) => {
    const exists = store.users.some(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (exists) {
      throw new DuplicateEmailError(
        "このメールアドレスは既に登録されています。"
      );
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

  if (isNotionConfigured()) {
    const expectedEmail = (
      process.env.APP_LOGIN_EMAIL || "demo@example.com"
    )
      .trim()
      .toLowerCase();
    const expectedPassword = process.env.APP_LOGIN_PASSWORD || "password123";

    if (
      safeEqualStrings(normalizedEmail, expectedEmail) &&
      safeEqualStrings(password, expectedPassword)
    ) {
      return getNotionOwnerUser();
    }
    return null;
  }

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
  if (isNotionConfigured()) {
    return userId === NOTION_OWNER_USER_ID ? getNotionOwnerUser() : null;
  }

  const store = await readRawStore(createInitialStore);
  const user = store.users.find((u) => u.id === userId);
  return user ? toSessionUser(user) : null;
}

function sortItems(items: Item[], sort: SortOption = "newest"): Item[] {
  const copy = [...items];
  switch (sort) {
    case "purchase_desc":
      return copy.sort((a, b) => {
        if (a.purchaseDate && b.purchaseDate) {
          const cmp = b.purchaseDate.localeCompare(a.purchaseDate);
          if (cmp !== 0) return cmp;
        } else if (a.purchaseDate && !b.purchaseDate) {
          return -1;
        } else if (!a.purchaseDate && b.purchaseDate) {
          return 1;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    case "purchase_asc":
      return copy.sort((a, b) => {
        if (a.purchaseDate && b.purchaseDate) {
          const cmp = a.purchaseDate.localeCompare(b.purchaseDate);
          if (cmp !== 0) return cmp;
        } else if (a.purchaseDate && !b.purchaseDate) {
          return -1;
        } else if (!a.purchaseDate && b.purchaseDate) {
          return 1;
        }
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      });
    case "oldest":
      return copy.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
          a.id.localeCompare(b.id)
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
          (a.price ?? Number.MAX_SAFE_INTEGER) -
          (b.price ?? Number.MAX_SAFE_INTEGER)
      );
    case "newest":
    default:
      return copy.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() ||
          b.id.localeCompare(a.id)
      );
  }
}

function matchesItemCategory(item: Item, category: string): boolean {
  if (item.category === category) return true;
  return Array.isArray(item.tags) && item.tags.includes(category);
}

export async function listUserItems(
  userId: number,
  options?: {
    category?: string | null;
    query?: string | null;
    sort?: SortOption;
  }
): Promise<Item[]> {
  let items: Item[];

  if (isNotionConfigured()) {
    const entries = await listNotionItemsWithLogs(userId);
    items = entries.map((e) => e.item);
  } else {
    const store = await readRawStore(createInitialStore);
    items = store.items.filter((item) => String(item.userId) === String(userId)).map((i) => ({
      ...i,
      id: String(i.id),
    }));
  }

  if (options?.category && options.category !== "all") {
    items = items.filter((item) =>
      matchesItemCategory(item, options.category!)
    );
  }

  const q = options?.query?.trim().toLowerCase();
  if (q) {
    items = items.filter((item) =>
      [
        item.name,
        item.category,
        ...(item.tags ?? []),
        item.salesLocation,
        item.maker,
        item.giftInfo,
        item.memo,
      ]
        .filter(Boolean)
        .some((field) => field!.toLowerCase().includes(q))
    );
  }

  return sortItems(items, options?.sort ?? "newest");
}

export async function getUserCategories(userId: number): Promise<string[]> {
  const categories = new Set<string>();

  if (isNotionConfigured()) {
    const entries = await listNotionItemsWithLogs(userId);
    for (const { item } of entries) {
      if (item.category.trim()) categories.add(item.category);
      for (const tag of item.tags ?? []) {
        if (tag.trim()) categories.add(tag.trim());
      }
    }
  } else {
    const store = await readRawStore(createInitialStore);
    for (const item of store.items) {
      if (item.userId === userId && item.category.trim()) {
        categories.add(item.category);
      }
    }
  }

  return [...categories].sort((a, b) => a.localeCompare(b, "ja"));
}

export async function getAvailableCategories(
  userId: number,
  currentCategory?: string | null
): Promise<string[]> {
  const merged = new Set<string>(DEFAULT_CATEGORIES);

  if (isNotionConfigured()) {
    const [schemaCats, itemCats] = await Promise.all([
      getNotionSchemaCategories().catch(() => []),
      getUserCategories(userId),
    ]);
    for (const cat of schemaCats) merged.add(cat);
    for (const cat of itemCats) merged.add(cat);
  } else {
    const userCategories = await getUserCategories(userId);
    for (const cat of userCategories) merged.add(cat);
  }

  if (currentCategory && currentCategory.trim()) {
    merged.add(currentCategory.trim());
  }
  return [...merged];
}

export async function getUserItemById(
  userId: number,
  itemId: string
): Promise<Item | null> {
  const targetId = String(itemId).trim();
  if (!targetId) return null;

  if (isNotionConfigured()) {
    const entries = await listNotionItemsWithLogs(userId);
    return entries.find((e) => e.item.id === targetId)?.item ?? null;
  }

  const store = await readRawStore(createInitialStore);
  const found = store.items.find(
    (i) => String(i.id) === targetId && i.userId === userId
  );
  return found ? { ...found, id: String(found.id) } : null;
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
    throw new BadRequestError("種類（カテゴリ）は必須です");
  }
  if (category.length > 100) {
    throw new BadRequestError("種類（カテゴリ）は100文字以内で入力してください");
  }

  const tags = Array.isArray(input.tags)
    ? input.tags
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim())
        .filter(Boolean)
    : undefined;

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

  const purchaseDate = normalizeBlankToNull(input.purchaseDate);
  if (purchaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(purchaseDate)) {
    throw new BadRequestError("日付は YYYY-MM-DD 形式で入力してください");
  }

  const isSelectShop = Boolean(input.isSelectShop);

  const giftInfo = normalizeBlankToNull(input.giftInfo);
  if (giftInfo && giftInfo.length > 255) {
    throw new BadRequestError("プレゼント情報は255文字以内で入力してください");
  }

  const relatedUrl = normalizeBlankToNull(input.relatedUrl);
  if (relatedUrl) {
    try {
      const parsed = new URL(relatedUrl);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new BadRequestError("関連リンクは http:// または https:// で入力してください");
      }
    } catch (err) {
      if (err instanceof BadRequestError) throw err;
      throw new BadRequestError("関連リンクのURL形式が正しくありません");
    }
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

  return {
    name,
    category,
    tags,
    salesLocation,
    price,
    maker,
    purchaseDate,
    isSelectShop,
    giftInfo,
    relatedUrl,
    memo,
    photoUrls,
  };
}

export async function createItem(
  userId: number,
  input: ItemCreateInput
): Promise<Item> {
  const validated = validateItemFields(input);

  if (isNotionConfigured()) {
    return createNotionItem(userId, validated);
  }

  return mutateStore(createInitialStore, (store) => {
    const now = new Date().toISOString();
    const mergedTags = Array.from(
      new Set([validated.category, ...(validated.tags ?? [])])
    );
    const item: Item = {
      id: String(store.nextItemId++),
      userId,
      name: validated.name,
      category: validated.category,
      tags: mergedTags,
      salesLocation: validated.salesLocation,
      price: validated.price,
      maker: validated.maker,
      purchaseDate: validated.purchaseDate,
      isSelectShop: validated.isSelectShop,
      giftInfo: validated.giftInfo,
      relatedUrl: validated.relatedUrl,
      notionUrl: null,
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
  itemId: string,
  input: ItemUpdateInput
): Promise<Item> {
  const targetId = String(itemId).trim();
  const validated = validateItemFields(input);

  if (isNotionConfigured()) {
    return updateNotionItem(userId, targetId, validated);
  }

  let removedPhotos: string[] = [];

  const updatedItem = await mutateStore(createInitialStore, (store) => {
    const item = store.items.find(
      (i) => String(i.id) === targetId && i.userId === userId
    );
    if (!item) {
      throw new NotFoundError(`アイテムが見つかりません: ${targetId}`);
    }

    item.id = String(item.id);
    item.name = validated.name;
    item.category = validated.category;
    item.tags = Array.from(
      new Set([validated.category, ...(validated.tags ?? [])])
    );
    item.salesLocation = validated.salesLocation;
    item.price = validated.price;
    item.maker = validated.maker;
    item.purchaseDate = validated.purchaseDate;
    item.isSelectShop = validated.isSelectShop;
    item.giftInfo = validated.giftInfo;
    item.relatedUrl = validated.relatedUrl;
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

export async function deleteItem(
  userId: number,
  itemId: string
): Promise<void> {
  const targetId = String(itemId).trim();

  if (isNotionConfigured()) {
    await archiveNotionItem(targetId);
    return;
  }

  let photosToDelete: string[] = [];

  await mutateStore(createInitialStore, (store) => {
    const idx = store.items.findIndex(
      (i) => String(i.id) === targetId && i.userId === userId
    );
    if (idx === -1) {
      throw new NotFoundError(`アイテムが見つかりません: ${targetId}`);
    }

    photosToDelete = [...store.items[idx].photoUrls];
    store.items.splice(idx, 1);
    store.usageLogs = store.usageLogs.filter(
      (log) => String(log.itemId) !== targetId
    );
  });

  await Promise.allSettled(
    photosToDelete.map((photoUrl) => deleteImageByPhotoUrl(photoUrl))
  );
}

export async function importSeedItemsForUser(userId: number): Promise<number> {
  if (isNotionConfigured()) {
    throw new BadRequestError(
      "Notion連携モードではNotionデータベースのアイテムが直接表示されるため、初期データインポートは不要です。"
    );
  }

  return mutateStore(createInitialStore, (store) => {
    const now = new Date().toISOString();
    let count = 0;
    for (const seed of SEED_ITEMS) {
      store.items.push({
        id: String(store.nextItemId++),
        userId,
        name: seed.name,
        category: seed.category,
        tags: [seed.category],
        salesLocation: seed.salesLocation,
        price: seed.price,
        maker: seed.maker,
        purchaseDate: null,
        isSelectShop: false,
        giftInfo: null,
        relatedUrl: null,
        notionUrl: null,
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
  itemId: string
): Promise<UsageLog[]> {
  const targetId = String(itemId).trim();

  if (isNotionConfigured()) {
    const entries = await listNotionItemsWithLogs(userId);
    const entry = entries.find((e) => e.item.id === targetId);
    if (!entry) {
      throw new NotFoundError(`アイテムが見つかりません: ${targetId}`);
    }
    return entry.usageLogs;
  }

  const store = await readRawStore(createInitialStore);
  const exists = store.items.some(
    (i) => String(i.id) === targetId && i.userId === userId
  );
  if (!exists) {
    throw new NotFoundError(`アイテムが見つかりません: ${targetId}`);
  }
  return store.usageLogs
    .filter((log) => String(log.itemId) === targetId && log.userId === userId)
    .map((l) => ({ ...l, id: String(l.id), itemId: String(l.itemId) }))
    .sort(
      (a, b) =>
        new Date(b.usedAt).getTime() - new Date(a.usedAt).getTime() ||
        b.id.localeCompare(a.id)
    );
}

export async function createUsageLog(
  userId: number,
  input: UsageLogCreateInput
): Promise<UsageLog> {
  const rawId =
    input.itemId !== undefined && input.itemId !== null
      ? String(input.itemId).trim()
      : "";
  if (!rawId) {
    throw new BadRequestError("アイテムIDは必須です");
  }

  const scene = normalizeBlankToNull(input.usageScene);
  if (scene && scene.length > 100) {
    throw new BadRequestError("使用シーンは100文字以内で入力してください");
  }

  if (isNotionConfigured()) {
    return appendNotionUsageLog(userId, rawId, scene);
  }

  return mutateStore(createInitialStore, (store) => {
    const item = store.items.find(
      (i) => String(i.id) === rawId && i.userId === userId
    );
    if (!item) {
      throw new NotFoundError(`アイテムが見つかりません: ${rawId}`);
    }

    const now = new Date().toISOString();
    item.usageCount = (item.usageCount ?? 0) + 1;
    item.updatedAt = now;

    const log: UsageLog = {
      id: String(store.nextUsageLogId++),
      itemId: String(item.id),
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
  const items = await listUserItems(userId);
  const counts = new Map<string, number>();

  for (const item of items) {
    const itemCats =
      item.tags && item.tags.length > 0 ? item.tags : [item.category];
    for (const cat of itemCats) {
      if (cat.trim()) {
        counts.set(cat, (counts.get(cat) ?? 0) + 1);
      }
    }
  }

  return [...counts.entries()]
    .map(([category, count]) => ({ category, count }))
    .sort(
      (a, b) => b.count - a.count || a.category.localeCompare(b.category, "ja")
    )
    .slice(0, safeLimit);
}

export async function getLongUnusedItems(
  userId: number,
  limit = 8
): Promise<Item[]> {
  const safeLimit = validateLimit(limit);

  if (isNotionConfigured()) {
    const entries = await listNotionItemsWithLogs(userId);
    return entries
      .slice()
      .sort((a, b) => {
        const aLast = a.usageLogs[0]
          ? new Date(a.usageLogs[0].usedAt).getTime()
          : 0;
        const bLast = b.usageLogs[0]
          ? new Date(b.usageLogs[0].usedAt).getTime()
          : 0;
        if (aLast !== bLast) return aLast - bLast;
        return a.item.usageCount - b.item.usageCount;
      })
      .slice(0, safeLimit)
      .map((e) => e.item);
  }

  const store = await readRawStore(createInitialStore);
  const lastUsedByItem = new Map<string, number>();

  for (const log of store.usageLogs) {
    if (log.userId === userId) {
      const ts = new Date(log.usedAt).getTime();
      const key = String(log.itemId);
      const prev = lastUsedByItem.get(key) ?? 0;
      if (ts > prev) lastUsedByItem.set(key, ts);
    }
  }

  return store.items
    .filter((item) => item.userId === userId)
    .map((i) => ({ ...i, id: String(i.id) }))
    .sort((a, b) => {
      const aLast = lastUsedByItem.get(a.id) ?? 0;
      const bLast = lastUsedByItem.get(b.id) ?? 0;
      if (aLast !== bLast) return aLast - bLast;
      return a.usageCount - b.usageCount;
    })
    .slice(0, safeLimit);
}
