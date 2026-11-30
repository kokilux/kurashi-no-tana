import {
  AppError,
  BadRequestError,
  type Item,
  NotFoundError,
  type UsageLog,
} from "./types";

export const DEFAULT_NOTION_DATABASE_ID = "00ead7a1c0c24277bfbaf76ede619118";
const NOTION_API_BASE = "https://api.notion.com/v1";
const NOTION_VERSION = "2025-09-03";
const NOTION_CACHE_TTL_MS = 15_000;
const RICH_TEXT_CHUNK_SIZE = 1800;

interface NotionPropertySchema {
  id: string;
  name: string;
  type: string;
  [key: string]: unknown;
}

interface ResolvedNotionTarget {
  mode: "data_source" | "database_legacy";
  targetId: string;
  databaseId: string;
  properties: Record<string, NotionPropertySchema>;
  resolvedAt: number;
}

interface NotionRichTextItem {
  plain_text?: string;
  text?: { content?: string };
}

interface NotionFileEntry {
  name?: string;
  type: "file" | "external" | "file_upload";
  file?: { url: string; expiry_time?: string };
  external?: { url: string };
  file_upload?: { id: string };
}

interface NotionPage {
  id: string;
  url?: string;
  archived?: boolean;
  in_trash?: boolean;
  created_time: string;
  last_edited_time: string;
  cover?: {
    type: "file" | "external";
    file?: { url: string };
    external?: { url: string };
  } | null;
  properties: Record<string, Record<string, unknown>>;
}

interface CachedItemsEntry {
  items: Array<{ item: Item; usageLogs: UsageLog[] }>;
  fetchedAt: number;
}

let cachedTarget: ResolvedNotionTarget | null = null;
let cachedItems: CachedItemsEntry | null = null;
let schemaEnsureAttempted = false;

export function isNotionConfigured(): boolean {
  return Boolean(process.env.NOTION_API_KEY?.trim());
}

export function getConfiguredNotionDatabaseId(): string {
  const raw =
    process.env.NOTION_DATABASE_ID?.trim() || DEFAULT_NOTION_DATABASE_ID;
  return normalizeNotionUuid(raw);
}

export function normalizeNotionUuid(raw: string): string {
  const cleaned = raw.trim();
  // Match 32 hex chars (with or without dashes), preferring path segment before ?v=
  const beforeQuery = cleaned.split("?")[0] ?? cleaned;
  const dashedMatch = beforeQuery.match(
    /([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/
  );
  if (dashedMatch) {
    return dashedMatch[1].toLowerCase();
  }

  const hex32Match = beforeQuery.match(/([0-9a-fA-F]{32})/);
  if (hex32Match) {
    const h = hex32Match[1].toLowerCase();
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(
      16,
      20
    )}-${h.slice(20, 32)}`;
  }

  throw new BadRequestError(`不正なNotion ID形式です: ${raw}`);
}

export function invalidateNotionCache(): void {
  cachedItems = null;
}

export function resetNotionInternalStateForTests(): void {
  cachedTarget = null;
  cachedItems = null;
  schemaEnsureAttempted = false;
}

function getNotionApiKey(): string {
  const key = process.env.NOTION_API_KEY?.trim();
  if (!key) {
    throw new AppError("NOTION_API_KEY が設定されていません", 500);
  }
  return key;
}

async function notionFetch<T = Record<string, unknown>>(
  endpoint: string,
  init?: RequestInit & { notionVersion?: string }
): Promise<{ status: number; ok: boolean; data: T }> {
  const apiKey = getNotionApiKey();
  const version = init?.notionVersion ?? NOTION_VERSION;
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);
  headers.set("Notion-Version", version);
  if (init?.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${NOTION_API_BASE}${endpoint}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, ok: res.ok, data };
}

function throwNotionHttpError(
  status: number,
  data: { code?: unknown; message?: unknown },
  context: string
): never {
  const code = typeof data.code === "string" ? data.code : "";
  const msg = typeof data.message === "string" ? data.message : "";

  if (status === 401) {
    throw new AppError(
      "Notion APIトークン（NOTION_API_KEY）が無効です。Vercelの環境変数を確認してください。",
      502
    );
  }
  if (status === 404 || code === "object_not_found") {
    throw new NotFoundError(
      `Notionの対象データにアクセスできません（${context}）。Notionでデータベースページの右上「•••」→「接続（Connections）」からインテグレーションを追加してください。`
    );
  }
  if (status === 429) {
    throw new AppError(
      "Notion APIのレート制限に達しました。数秒待ってから再試行してください。",
      429
    );
  }
  throw new AppError(
    `Notion連携エラー（${context}: ${status} ${code} ${msg}）`,
    status >= 400 && status < 500 ? 400 : 502
  );
}

async function resolveNotionTarget(forceRefresh = false): Promise<ResolvedNotionTarget> {
  if (
    !forceRefresh &&
    cachedTarget &&
    Date.now() - cachedTarget.resolvedAt < 5 * 60_000
  ) {
    return cachedTarget;
  }

  const configuredId = getConfiguredNotionDatabaseId();
  let resolved: ResolvedNotionTarget | null = null;

  // 1. Try 2025-09-03 GET /databases/{id} -> data_sources[0].id -> GET /data_sources/{dsId}
  const dbRes = await notionFetch<{
    id?: string;
    data_sources?: Array<{ id: string }>;
    properties?: Record<string, NotionPropertySchema>;
    code?: string;
    message?: string;
  }>(`/databases/${configuredId}`);

  if (dbRes.ok) {
    const dsId = dbRes.data.data_sources?.[0]?.id;
    if (dsId) {
      const dsRes = await notionFetch<{
        id: string;
        properties: Record<string, NotionPropertySchema>;
      }>(`/data_sources/${dsId}`);
      if (dsRes.ok && dsRes.data.properties) {
        resolved = {
          mode: "data_source",
          targetId: dsRes.data.id,
          databaseId: dbRes.data.id || configuredId,
          properties: dsRes.data.properties,
          resolvedAt: Date.now(),
        };
      }
    } else if (dbRes.data.properties) {
      resolved = {
        mode: "database_legacy",
        targetId: dbRes.data.id || configuredId,
        databaseId: dbRes.data.id || configuredId,
        properties: dbRes.data.properties,
        resolvedAt: Date.now(),
      };
    }
  } else if (dbRes.status === 401) {
    throwNotionHttpError(dbRes.status, dbRes.data, "データベース取得");
  }

  // 2. Fallback: maybe configuredId is directly a data_source_id
  if (!resolved) {
    const dsDirect = await notionFetch<{
      id: string;
      parent?: { database_id?: string };
      properties?: Record<string, NotionPropertySchema>;
    }>(`/data_sources/${configuredId}`);

    if (dsDirect.ok && dsDirect.data.properties) {
      resolved = {
        mode: "data_source",
        targetId: dsDirect.data.id,
        databaseId: dsDirect.data.parent?.database_id || configuredId,
        properties: dsDirect.data.properties,
        resolvedAt: Date.now(),
      };
    }
  }

  // 3. Fallback: maybe configuredId is a parent page holding an inline child_database
  if (!resolved) {
    const blocksRes = await notionFetch<{
      results?: Array<{ id: string; type: string }>;
    }>(`/blocks/${configuredId}/children?page_size=100`);

    if (blocksRes.ok && Array.isArray(blocksRes.data.results)) {
      const childDb = blocksRes.data.results.find(
        (b) => b.type === "child_database"
      );
      if (childDb) {
        const subDb = await notionFetch<{
          id: string;
          data_sources?: Array<{ id: string }>;
        }>(`/databases/${childDb.id}`);
        const dsId = subDb.data.data_sources?.[0]?.id;
        if (subDb.ok && dsId) {
          const dsRes = await notionFetch<{
            id: string;
            properties: Record<string, NotionPropertySchema>;
          }>(`/data_sources/${dsId}`);
          if (dsRes.ok && dsRes.data.properties) {
            resolved = {
              mode: "data_source",
              targetId: dsRes.data.id,
              databaseId: subDb.data.id,
              properties: dsRes.data.properties,
              resolvedAt: Date.now(),
            };
          }
        }
      }
    }
  }

  // 4. Final fallback: Notion-Version 2022-06-28 classic database endpoint
  if (!resolved) {
    const legacyDb = await notionFetch<{
      id: string;
      properties?: Record<string, NotionPropertySchema>;
      code?: string;
      message?: string;
    }>(`/databases/${configuredId}`, { notionVersion: "2022-06-28" });

    if (legacyDb.ok && legacyDb.data.properties) {
      resolved = {
        mode: "database_legacy",
        targetId: legacyDb.data.id || configuredId,
        databaseId: legacyDb.data.id || configuredId,
        properties: legacyDb.data.properties,
        resolvedAt: Date.now(),
      };
    } else {
      throwNotionHttpError(
        legacyDb.status,
        legacyDb.data,
        `ID: ${configuredId}`
      );
    }
  }

  // Best-effort ensure app extension columns (メモ, 使用回数, 使用履歴) exist
  if (!schemaEnsureAttempted) {
    schemaEnsureAttempted = true;
    const toAdd: Record<string, unknown> = {};
    if (!findPropertyByName(resolved.properties, ["メモ", "Memo"])) {
      toAdd["メモ"] = { rich_text: {} };
    }
    if (!findPropertyByName(resolved.properties, ["使用回数"])) {
      toAdd["使用回数"] = { number: { format: "number" } };
    }
    if (!findPropertyByName(resolved.properties, ["使用履歴"])) {
      toAdd["使用履歴"] = { rich_text: {} };
    }

    if (Object.keys(toAdd).length > 0) {
      const patchEndpoint =
        resolved.mode === "data_source"
          ? `/data_sources/${resolved.targetId}`
          : `/databases/${resolved.targetId}`;
      const patchVersion =
        resolved.mode === "data_source" ? NOTION_VERSION : "2022-06-28";
      const patchRes = await notionFetch<{
        properties?: Record<string, NotionPropertySchema>;
      }>(patchEndpoint, {
        method: "PATCH",
        notionVersion: patchVersion,
        body: JSON.stringify({ properties: toAdd }),
      });

      if (patchRes.ok && patchRes.data.properties) {
        resolved.properties = patchRes.data.properties;
      }
    }
  }

  cachedTarget = resolved;
  return resolved;
}

function findPropertyByType(
  properties: Record<string, NotionPropertySchema>,
  type: string
): NotionPropertySchema | undefined {
  return Object.values(properties).find((p) => p.type === type);
}

function findPropertyByName(
  properties: Record<string, NotionPropertySchema>,
  candidates: string[]
): NotionPropertySchema | undefined {
  for (const name of candidates) {
    if (properties[name]) return properties[name];
  }
  const lowerMap = new Map<string, NotionPropertySchema>();
  for (const [k, v] of Object.entries(properties)) {
    lowerMap.set(k.trim().toLowerCase(), v);
  }
  for (const name of candidates) {
    const found = lowerMap.get(name.trim().toLowerCase());
    if (found) return found;
  }
  return undefined;
}

function readRichTextPlain(raw: unknown): string {
  if (!Array.isArray(raw)) return "";
  return (raw as NotionRichTextItem[])
    .map((r) => r.plain_text ?? r.text?.content ?? "")
    .join("");
}

function buildRichTextChunks(
  text: string | null | undefined
): Array<{ type: "text"; text: { content: string } }> {
  if (!text) return [];
  const chunks: Array<{ type: "text"; text: { content: string } }> = [];
  for (let i = 0; i < text.length && chunks.length < 100; i += RICH_TEXT_CHUNK_SIZE) {
    chunks.push({
      type: "text",
      text: { content: text.slice(i, i + RICH_TEXT_CHUNK_SIZE) },
    });
  }
  return chunks;
}

function sanitizeSelectOption(val: string): string {
  // Notion select/multi_select option names disallow commas
  return val.replace(/,/g, "、").trim().slice(0, 100);
}

function readTextLikeProperty(prop: Record<string, unknown> | undefined): string | null {
  if (!prop) return null;
  const type = prop.type as string | undefined;
  switch (type) {
    case "rich_text":
    case "title": {
      const s = readRichTextPlain(prop[type]).trim();
      return s || null;
    }
    case "select": {
      const sel = prop.select as { name?: string } | null | undefined;
      return sel?.name?.trim() || null;
    }
    case "multi_select": {
      const ms = prop.multi_select as Array<{ name?: string }> | undefined;
      const joined = (ms ?? [])
        .map((o) => o.name?.trim())
        .filter(Boolean)
        .join("・");
      return joined || null;
    }
    case "url": {
      const u = prop.url as string | null | undefined;
      return u?.trim() || null;
    }
    case "people": {
      const people = prop.people as Array<{ name?: string }> | undefined;
      const names = (people ?? [])
        .map((p) => p.name?.trim())
        .filter(Boolean)
        .join(", ");
      return names || null;
    }
    case "checkbox": {
      return prop.checkbox ? "あり" : null;
    }
    default:
      return null;
  }
}

function writeTextLikeProperty(
  schemaProp: NotionPropertySchema,
  value: string | null
): Record<string, unknown> | undefined {
  switch (schemaProp.type) {
    case "rich_text":
      return { rich_text: buildRichTextChunks(value) };
    case "select":
      return {
        select: value ? { name: sanitizeSelectOption(value) } : null,
      };
    case "multi_select": {
      const parts = value
        ? value
            .split(/[・,、/]+/)
            .map((s) => sanitizeSelectOption(s))
            .filter(Boolean)
        : [];
      return { multi_select: parts.map((name) => ({ name })) };
    }
    case "url":
      return { url: value || null };
    case "checkbox":
      return {
        checkbox: Boolean(
          value && value !== "false" && value !== "0" && value !== "なし"
        ),
      };
    default:
      return undefined;
  }
}

function parseUsageLogsFromText(
  pageId: string,
  userId: number,
  rawText: string
): UsageLog[] {
  if (!rawText.trim()) return [];
  const lines = rawText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const logs: UsageLog[] = [];
  lines.forEach((line, index) => {
    const sepIdx = line.indexOf("|");
    let usedAt = new Date().toISOString();
    let scene: string | null = null;

    if (sepIdx >= 0) {
      const rawDate = line.slice(0, sepIdx).trim();
      const rawScene = line.slice(sepIdx + 1).trim();
      const parsed = new Date(rawDate);
      if (!Number.isNaN(parsed.getTime())) {
        usedAt = parsed.toISOString();
      }
      scene = rawScene || null;
    } else {
      const parsed = new Date(line);
      if (!Number.isNaN(parsed.getTime())) {
        usedAt = parsed.toISOString();
      } else {
        scene = line;
      }
    }

    logs.push({
      id: `${pageId}-log-${index}`,
      itemId: pageId,
      userId,
      usageScene: scene,
      usedAt,
      createdAt: usedAt,
    });
  });

  return logs.sort(
    (a, b) => new Date(b.usedAt).getTime() - new Date(a.usedAt).getTime()
  );
}

function serializeUsageLogsToText(logs: UsageLog[]): string {
  return logs
    .slice(0, 500)
    .map((l) => `${l.usedAt} | ${l.usageScene ?? ""}`.trim())
    .join("\n");
}

function mapNotionPageToItem(
  page: NotionPage,
  schemaProps: Record<string, NotionPropertySchema>,
  userId: number
): { item: Item; usageLogs: UsageLog[] } {
  const props = page.properties ?? {};

  // 1. Title (名前)
  const titleSchema = findPropertyByType(schemaProps, "title");
  const titleProp = titleSchema
    ? props[titleSchema.name]
    : Object.values(props).find((p) => p?.type === "title");
  const name = readTextLikeProperty(titleProp) || "名称未設定";

  // 2. Category / Tags (種類)
  const kindSchema = findPropertyByName(schemaProps, [
    "種類",
    "カテゴリ",
    "Category",
  ]);
  const kindProp = kindSchema ? props[kindSchema.name] : undefined;
  let tags: string[] = [];
  let category = "未分類";
  if (kindProp?.type === "multi_select" && Array.isArray(kindProp.multi_select)) {
    tags = (kindProp.multi_select as Array<{ name?: string }>)
      .map((o) => o.name?.trim() ?? "")
      .filter(Boolean);
    category = tags[0] || "未分類";
  } else {
    const single = readTextLikeProperty(kindProp);
    if (single) {
      category = single;
      tags = [single];
    }
  }

  // 3. Sales Location (販売地)
  const locSchema = findPropertyByName(schemaProps, ["販売地", "購入場所", "産地"]);
  const salesLocation = locSchema
    ? readTextLikeProperty(props[locSchema.name])
    : null;

  // 4. Price (値段)
  const priceSchema = findPropertyByName(schemaProps, ["値段", "価格", "Price"]);
  const priceProp = priceSchema ? props[priceSchema.name] : undefined;
  const rawNumber =
    priceProp?.type === "number" ? (priceProp.number as number | null) : null;
  const price =
    typeof rawNumber === "number" && Number.isFinite(rawNumber)
      ? Math.round(rawNumber)
      : null;

  // 5. Maker (窯元)
  const makerSchema = findPropertyByName(schemaProps, ["窯元", "メーカー", "作家"]);
  const maker = makerSchema
    ? readTextLikeProperty(props[makerSchema.name])
    : null;

  // 6. Purchase Date (Date)
  const dateSchema = findPropertyByName(schemaProps, ["Date", "購入日", "日付"]);
  const dateProp = dateSchema ? props[dateSchema.name] : undefined;
  const rawDateObj =
    dateProp?.type === "date"
      ? (dateProp.date as { start?: string } | null)
      : null;
  const purchaseDate = rawDateObj?.start ? rawDateObj.start.slice(0, 10) : null;

  // 7. Files & media + Cover (写真)
  const filesSchema =
    findPropertyByName(schemaProps, ["Files & media", "写真", "画像", "Files"]) ??
    findPropertyByType(schemaProps, "files");
  const filesProp = filesSchema ? props[filesSchema.name] : undefined;
  const filesArr =
    filesProp?.type === "files" && Array.isArray(filesProp.files)
      ? (filesProp.files as NotionFileEntry[])
      : [];

  const photoUrls: string[] = filesArr.map(
    (_, idx) => `/api/notion-image/${page.id}/${idx}`
  );
  if (photoUrls.length === 0 && page.cover) {
    photoUrls.push(`/api/notion-image/${page.id}/cover`);
  }

  // 8. Select Shop (セレクトショップ)
  const selectShopSchema = findPropertyByName(schemaProps, [
    "セレクトショップ",
    "Select shop",
  ]);
  const selectShopProp = selectShopSchema
    ? props[selectShopSchema.name]
    : undefined;
  const isSelectShop =
    selectShopProp?.type === "checkbox" ? Boolean(selectShopProp.checkbox) : false;

  // 9. Gift (プレゼント)
  const giftSchema = findPropertyByName(schemaProps, ["プレゼント", "Gift"]);
  const giftInfo = giftSchema
    ? readTextLikeProperty(props[giftSchema.name])
    : null;

  // 10. Related Link (関連リンク)
  const linkSchema = findPropertyByName(schemaProps, ["関連リンク", "URL", "Link"]);
  const relatedUrl = linkSchema
    ? readTextLikeProperty(props[linkSchema.name])
    : null;

  // 11. Memo, Usage Count, Usage History
  const memoSchema = findPropertyByName(schemaProps, ["メモ", "Memo", "備考"]);
  const memo = memoSchema ? readTextLikeProperty(props[memoSchema.name]) : null;

  const historySchema = findPropertyByName(schemaProps, ["使用履歴"]);
  const rawHistory = historySchema
    ? readTextLikeProperty(props[historySchema.name]) ?? ""
    : "";
  const usageLogs = parseUsageLogsFromText(page.id, userId, rawHistory);

  const countSchema = findPropertyByName(schemaProps, ["使用回数"]);
  const countProp = countSchema ? props[countSchema.name] : undefined;
  const explicitCount =
    countProp?.type === "number" && typeof countProp.number === "number"
      ? countProp.number
      : null;
  const usageCount =
    explicitCount !== null
      ? Math.max(explicitCount, usageLogs.length)
      : usageLogs.length;

  const item: Item = {
    id: page.id,
    userId,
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
    notionUrl: page.url ?? null,
    memo,
    photoUrls,
    usageCount,
    createdAt: page.created_time,
    updatedAt: page.last_edited_time,
  };

  return { item, usageLogs };
}

async function fetchAllFromNotion(
  userId: number
): Promise<Array<{ item: Item; usageLogs: UsageLog[] }>> {
  if (
    cachedItems &&
    Date.now() - cachedItems.fetchedAt < NOTION_CACHE_TTL_MS
  ) {
    return cachedItems.items;
  }

  const target = await resolveNotionTarget();
  const pages: NotionPage[] = [];
  let cursor: string | undefined;

  while (true) {
    const queryEndpoint =
      target.mode === "data_source"
        ? `/data_sources/${target.targetId}/query`
        : `/databases/${target.targetId}/query`;
    const queryVersion =
      target.mode === "data_source" ? NOTION_VERSION : "2022-06-28";

    const body: Record<string, unknown> = {
      page_size: 100,
    };
    if (cursor) body.start_cursor = cursor;

    const res = await notionFetch<{
      results?: NotionPage[];
      has_more?: boolean;
      next_cursor?: string | null;
      code?: string;
      message?: string;
    }>(queryEndpoint, {
      method: "POST",
      notionVersion: queryVersion,
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throwNotionHttpError(res.status, res.data, "データベース一覧取得");
    }

    for (const p of res.data.results ?? []) {
      if (!p.archived && !p.in_trash) {
        pages.push(p);
      }
    }

    if (!res.data.has_more || !res.data.next_cursor) {
      break;
    }
    cursor = res.data.next_cursor;
  }

  const mapped = pages.map((page) =>
    mapNotionPageToItem(page, target.properties, userId)
  );
  cachedItems = { items: mapped, fetchedAt: Date.now() };
  return mapped;
}

export async function listNotionItemsWithLogs(
  userId: number
): Promise<Array<{ item: Item; usageLogs: UsageLog[] }>> {
  return fetchAllFromNotion(userId);
}

export async function getNotionSchemaCategories(): Promise<string[]> {
  const target = await resolveNotionTarget();
  const kindSchema = findPropertyByName(target.properties, [
    "種類",
    "カテゴリ",
    "Category",
  ]);
  if (!kindSchema) return [];

  const options =
    (kindSchema.multi_select as { options?: Array<{ name?: string }> } | undefined)
      ?.options ??
    (kindSchema.select as { options?: Array<{ name?: string }> } | undefined)
      ?.options ??
    [];

  return options
    .map((o) => o.name?.trim() ?? "")
    .filter(Boolean);
}

export async function uploadImageToNotion(params: {
  buffer: Buffer;
  filename: string;
  contentType: string;
}): Promise<string> {
  if (params.buffer.byteLength > 5 * 1024 * 1024) {
    throw new BadRequestError(
      "Notionへの画像アップロードは5MB以下にしてください（自動で圧縮されますが、元画像が大きすぎます）"
    );
  }

  const createRes = await notionFetch<{
    id?: string;
    code?: string;
    message?: string;
  }>("/file_uploads", {
    method: "POST",
    body: JSON.stringify({
      mode: "single_part",
      filename: params.filename,
      content_type: params.contentType,
    }),
  });

  if (!createRes.ok || !createRes.data.id) {
    throwNotionHttpError(
      createRes.status,
      createRes.data,
      "Notion画像アップロード初期化"
    );
  }

  const uploadId = createRes.data.id;
  const formData = new FormData();
  const blob = new Blob([new Uint8Array(params.buffer)], {
    type: params.contentType,
  });
  formData.append("file", blob, params.filename);

  const sendRes = await notionFetch<{
    id?: string;
    status?: string;
    code?: string;
    message?: string;
  }>(`/file_uploads/${uploadId}/send`, {
    method: "POST",
    body: formData,
  });

  if (!sendRes.ok) {
    throwNotionHttpError(
      sendRes.status,
      sendRes.data,
      "Notion画像バイナリ送信"
    );
  }

  return `notion-upload:${uploadId}:${encodeURIComponent(params.filename)}`;
}

async function buildNotionFilesPayload(
  photoUrls: string[],
  existingPage?: NotionPage,
  filesPropName?: string
): Promise<NotionFileEntry[]> {
  const existingFiles =
    existingPage && filesPropName
      ? ((existingPage.properties?.[filesPropName]?.files as
          | NotionFileEntry[]
          | undefined) ?? [])
      : [];

  const result: NotionFileEntry[] = [];

  for (const url of photoUrls) {
    if (url.startsWith("notion-upload:")) {
      const rest = url.slice("notion-upload:".length);
      const sep = rest.indexOf(":");
      const uploadId = sep >= 0 ? rest.slice(0, sep) : rest;
      const name =
        sep >= 0 ? decodeURIComponent(rest.slice(sep + 1)) : "photo.jpg";
      result.push({
        type: "file_upload",
        name,
        file_upload: { id: uploadId },
      });
      continue;
    }

    const proxyMatch = url.match(/^\/api\/notion-image\/([^/]+)\/(\d+)$/);
    if (proxyMatch) {
      const idx = Number.parseInt(proxyMatch[2], 10);
      const entry = existingFiles[idx];
      if (entry) {
        if (entry.type === "external" && entry.external?.url) {
          result.push({
            type: "external",
            name: entry.name || "photo",
            external: { url: entry.external.url },
          });
        } else if (entry.type === "file" && entry.file?.url) {
          // Re-upload retained Notion-hosted S3 file so Notion PATCH accepts it
          const imgRes = await fetch(entry.file.url);
          if (imgRes.ok) {
            const arrayBuf = await imgRes.arrayBuffer();
            const contentType =
              imgRes.headers.get("content-type") || "image/jpeg";
            const fileName = entry.name || "photo.jpg";
            const token = await uploadImageToNotion({
              buffer: Buffer.from(arrayBuf),
              filename: fileName,
              contentType,
            });
            const uploadId = token.split(":")[1];
            result.push({
              type: "file_upload",
              name: fileName,
              file_upload: { id: uploadId },
            });
          }
        }
      }
      continue;
    }

    if (url.startsWith("https://") || url.startsWith("http://")) {
      result.push({
        type: "external",
        name: "photo",
        external: { url },
      });
    }
  }

  return result;
}

function buildPropertiesWritePayload(
  schemaProps: Record<string, NotionPropertySchema>,
  fields: {
    name: string;
    category: string;
    tags?: string[];
    salesLocation: string | null;
    price: number | null;
    maker: string | null;
    purchaseDate: string | null;
    isSelectShop: boolean;
    giftInfo: string | null;
    relatedUrl: string | null;
    memo: string | null;
  }
): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  // Title
  const titleSchema = findPropertyByType(schemaProps, "title");
  const titleKey = titleSchema?.name || "Name";
  out[titleKey] = {
    title: buildRichTextChunks(fields.name),
  };

  // Category / Tags (種類)
  const kindSchema = findPropertyByName(schemaProps, [
    "種類",
    "カテゴリ",
    "Category",
  ]);
  if (kindSchema) {
    const mergedTags = Array.from(
      new Set(
        [fields.category, ...(fields.tags ?? [])]
          .map((t) => sanitizeSelectOption(t))
          .filter(Boolean)
      )
    );
    if (kindSchema.type === "multi_select") {
      out[kindSchema.name] = {
        multi_select: mergedTags.map((name) => ({ name })),
      };
    } else {
      const written = writeTextLikeProperty(kindSchema, fields.category);
      if (written) out[kindSchema.name] = written;
    }
  }

  // Sales Location (販売地)
  const locSchema = findPropertyByName(schemaProps, ["販売地", "購入場所", "産地"]);
  if (locSchema) {
    const written = writeTextLikeProperty(locSchema, fields.salesLocation);
    if (written) out[locSchema.name] = written;
  }

  // Price (値段)
  const priceSchema = findPropertyByName(schemaProps, ["値段", "価格", "Price"]);
  if (priceSchema && priceSchema.type === "number") {
    out[priceSchema.name] = { number: fields.price };
  }

  // Maker (窯元)
  const makerSchema = findPropertyByName(schemaProps, ["窯元", "メーカー", "作家"]);
  if (makerSchema) {
    const written = writeTextLikeProperty(makerSchema, fields.maker);
    if (written) out[makerSchema.name] = written;
  }

  // Date (購入日)
  const dateSchema = findPropertyByName(schemaProps, ["Date", "購入日", "日付"]);
  if (dateSchema && dateSchema.type === "date") {
    out[dateSchema.name] = {
      date: fields.purchaseDate ? { start: fields.purchaseDate } : null,
    };
  }

  // Select Shop (セレクトショップ)
  const selectShopSchema = findPropertyByName(schemaProps, [
    "セレクトショップ",
    "Select shop",
  ]);
  if (selectShopSchema && selectShopSchema.type === "checkbox") {
    out[selectShopSchema.name] = { checkbox: Boolean(fields.isSelectShop) };
  }

  // Gift (プレゼント)
  const giftSchema = findPropertyByName(schemaProps, ["プレゼント", "Gift"]);
  if (giftSchema) {
    const written = writeTextLikeProperty(giftSchema, fields.giftInfo);
    if (written) out[giftSchema.name] = written;
  }

  // Related URL (関連リンク)
  const linkSchema = findPropertyByName(schemaProps, ["関連リンク", "URL", "Link"]);
  if (linkSchema) {
    const written = writeTextLikeProperty(linkSchema, fields.relatedUrl);
    if (written) out[linkSchema.name] = written;
  }

  // Memo (メモ)
  const memoSchema = findPropertyByName(schemaProps, ["メモ", "Memo", "備考"]);
  if (memoSchema) {
    const written = writeTextLikeProperty(memoSchema, fields.memo);
    if (written) out[memoSchema.name] = written;
  }

  return out;
}

export async function createNotionItem(
  userId: number,
  fields: {
    name: string;
    category: string;
    tags?: string[];
    salesLocation: string | null;
    price: number | null;
    maker: string | null;
    purchaseDate: string | null;
    isSelectShop: boolean;
    giftInfo: string | null;
    relatedUrl: string | null;
    memo: string | null;
    photoUrls?: string[];
  }
): Promise<Item> {
  const target = await resolveNotionTarget();
  const properties = buildPropertiesWritePayload(target.properties, fields);

  const countSchema = findPropertyByName(target.properties, ["使用回数"]);
  if (countSchema && countSchema.type === "number") {
    properties[countSchema.name] = { number: 0 };
  }

  const filesSchema =
    findPropertyByName(target.properties, ["Files & media", "写真", "画像", "Files"]) ??
    findPropertyByType(target.properties, "files");
  if (filesSchema && fields.photoUrls && fields.photoUrls.length > 0) {
    const filesPayload = await buildNotionFilesPayload(fields.photoUrls);
    properties[filesSchema.name] = { files: filesPayload };
  }

  const parent =
    target.mode === "data_source"
      ? { type: "data_source_id", data_source_id: target.targetId }
      : { database_id: target.targetId };
  const version =
    target.mode === "data_source" ? NOTION_VERSION : "2022-06-28";

  const res = await notionFetch<NotionPage & { code?: string; message?: string }>(
    "/pages",
    {
      method: "POST",
      notionVersion: version,
      body: JSON.stringify({ parent, properties }),
    }
  );

  if (!res.ok) {
    throwNotionHttpError(res.status, res.data, "Notionページ作成");
  }

  invalidateNotionCache();
  return mapNotionPageToItem(res.data, target.properties, userId).item;
}

export async function updateNotionItem(
  userId: number,
  pageId: string,
  fields: {
    name: string;
    category: string;
    tags?: string[];
    salesLocation: string | null;
    price: number | null;
    maker: string | null;
    purchaseDate: string | null;
    isSelectShop: boolean;
    giftInfo: string | null;
    relatedUrl: string | null;
    memo: string | null;
    photoUrls?: string[];
  }
): Promise<Item> {
  const normalizedPageId = normalizeNotionUuid(pageId);
  const target = await resolveNotionTarget();

  // Fetch current page first to verify existence & compare photos
  const currentRes = await notionFetch<
    NotionPage & { code?: string; message?: string }
  >(`/pages/${normalizedPageId}`);
  if (!currentRes.ok || currentRes.data.archived || currentRes.data.in_trash) {
    throw new NotFoundError(`アイテムが見つかりません: ${pageId}`);
  }

  const existingMapped = mapNotionPageToItem(
    currentRes.data,
    target.properties,
    userId
  ).item;

  const properties = buildPropertiesWritePayload(target.properties, fields);

  const filesSchema =
    findPropertyByName(target.properties, ["Files & media", "写真", "画像", "Files"]) ??
    findPropertyByType(target.properties, "files");

  if (filesSchema && fields.photoUrls !== undefined) {
    const unchanged =
      fields.photoUrls.length === existingMapped.photoUrls.length &&
      fields.photoUrls.every((u, idx) => u === existingMapped.photoUrls[idx]);

    if (!unchanged) {
      const filesPayload = await buildNotionFilesPayload(
        fields.photoUrls,
        currentRes.data,
        filesSchema.name
      );
      properties[filesSchema.name] = { files: filesPayload };
    }
  }

  const updateRes = await notionFetch<
    NotionPage & { code?: string; message?: string }
  >(`/pages/${normalizedPageId}`, {
    method: "PATCH",
    body: JSON.stringify({ properties }),
  });

  if (!updateRes.ok) {
    throwNotionHttpError(updateRes.status, updateRes.data, "Notionページ更新");
  }

  invalidateNotionCache();
  return mapNotionPageToItem(updateRes.data, target.properties, userId).item;
}

export async function archiveNotionItem(pageId: string): Promise<void> {
  const normalizedPageId = normalizeNotionUuid(pageId);
  const res = await notionFetch<{ code?: string; message?: string }>(
    `/pages/${normalizedPageId}`,
    {
      method: "PATCH",
      body: JSON.stringify({ archived: true }),
    }
  );

  if (!res.ok) {
    throwNotionHttpError(res.status, res.data, "Notionページ削除");
  }
  invalidateNotionCache();
}

export async function appendNotionUsageLog(
  userId: number,
  pageId: string,
  scene: string | null
): Promise<UsageLog> {
  const normalizedPageId = normalizeNotionUuid(pageId);
  const target = await resolveNotionTarget();

  const currentRes = await notionFetch<
    NotionPage & { code?: string; message?: string }
  >(`/pages/${normalizedPageId}`);
  if (!currentRes.ok || currentRes.data.archived || currentRes.data.in_trash) {
    throw new NotFoundError(`アイテムが見つかりません: ${pageId}`);
  }

  const { item, usageLogs } = mapNotionPageToItem(
    currentRes.data,
    target.properties,
    userId
  );

  const now = new Date().toISOString();
  const newLog: UsageLog = {
    id: `${normalizedPageId}-log-${Date.now()}`,
    itemId: normalizedPageId,
    userId,
    usageScene: scene,
    usedAt: now,
    createdAt: now,
  };

  const nextLogs = [newLog, ...usageLogs];
  const nextCount = item.usageCount + 1;

  const properties: Record<string, unknown> = {};
  const countSchema = findPropertyByName(target.properties, ["使用回数"]);
  if (countSchema && countSchema.type === "number") {
    properties[countSchema.name] = { number: nextCount };
  }

  const historySchema = findPropertyByName(target.properties, ["使用履歴"]);
  if (historySchema && historySchema.type === "rich_text") {
    properties[historySchema.name] = {
      rich_text: buildRichTextChunks(serializeUsageLogsToText(nextLogs)),
    };
  }

  if (Object.keys(properties).length > 0) {
    const updateRes = await notionFetch<{ code?: string; message?: string }>(
      `/pages/${normalizedPageId}`,
      {
        method: "PATCH",
        body: JSON.stringify({ properties }),
      }
    );
    if (!updateRes.ok) {
      throwNotionHttpError(updateRes.status, updateRes.data, "使用履歴の記録");
    }
  }

  invalidateNotionCache();
  return newLog;
}

export async function readNotionPageImage(
  pageId: string,
  indexOrCover: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  const normalizedPageId = normalizeNotionUuid(pageId);
  const target = await resolveNotionTarget();

  const pageRes = await notionFetch<NotionPage>(`/pages/${normalizedPageId}`);
  if (!pageRes.ok || pageRes.data.archived || pageRes.data.in_trash) {
    return null;
  }

  let targetUrl: string | undefined;

  if (indexOrCover === "cover") {
    const cover = pageRes.data.cover;
    targetUrl = cover?.file?.url ?? cover?.external?.url;
  } else {
    const idx = Number.parseInt(indexOrCover, 10);
    if (!Number.isInteger(idx) || idx < 0) {
      throw new BadRequestError("不正な画像インデックスです");
    }
    const filesSchema =
      findPropertyByName(target.properties, [
        "Files & media",
        "写真",
        "画像",
        "Files",
      ]) ?? findPropertyByType(target.properties, "files");

    const filesProp = filesSchema
      ? pageRes.data.properties?.[filesSchema.name]
      : undefined;
    const filesArr =
      filesProp?.type === "files" && Array.isArray(filesProp.files)
        ? (filesProp.files as NotionFileEntry[])
        : [];

    const entry = filesArr[idx];
    targetUrl = entry?.file?.url ?? entry?.external?.url;
  }

  if (!targetUrl) return null;

  const imgRes = await fetch(targetUrl, { cache: "no-store" });
  if (!imgRes.ok) return null;

  const arrayBuffer = await imgRes.arrayBuffer();
  const contentType = imgRes.headers.get("content-type") || "image/jpeg";
  return { buffer: Buffer.from(arrayBuffer), contentType };
}
