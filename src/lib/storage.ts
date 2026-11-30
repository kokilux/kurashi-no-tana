import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { BlobAccessError, BlobNotFoundError, del, get, put } from "@vercel/blob";
import { decryptStoreJson, encryptStoreJson } from "./crypto";
import { isNotionConfigured, uploadImageToNotion } from "./notion";
import { BadRequestError, type StoreData } from "./types";

const STORE_BLOB_PATH = "kurashi-db/store-v1.enc";
const PHOTO_BLOB_PREFIX = "photos/";
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp"]);
const CONTENT_TYPE_TO_EXTENSION: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
};

const EXTENSION_TO_CONTENT_TYPE: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

export type StorageMode =
  | "notion"
  | "vercel-blob"
  | "local-disk"
  | "vercel-ephemeral";

export function isBlobConfigured(): boolean {
  return Boolean(
    process.env.BLOB_READ_WRITE_TOKEN ||
      (process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN)
  );
}

export function getStorageMode(): StorageMode {
  if (isNotionConfigured()) {
    return "notion";
  }
  if (isBlobConfigured()) {
    return "vercel-blob";
  }
  if (process.env.VERCEL === "1") {
    return "vercel-ephemeral";
  }
  return "local-disk";
}

function getLocalDataDir(): string {
  if (process.env.KURASHI_DATA_DIR) {
    return path.resolve(process.env.KURASHI_DATA_DIR);
  }
  if (process.env.VERCEL === "1") {
    return "/tmp/kurashi-data";
  }
  return path.resolve(process.cwd(), ".data");
}

let detectedBlobAccess: "public" | "private" = "public";

async function withBlobAccessFallback<T>(
  op: (access: "public" | "private") => Promise<T>
): Promise<T> {
  try {
    return await op(detectedBlobAccess);
  } catch (err) {
    if (err instanceof BlobAccessError) {
      detectedBlobAccess = detectedBlobAccess === "public" ? "private" : "public";
      return await op(detectedBlobAccess);
    }
    throw err;
  }
}

async function streamToBuffer(
  stream: ReadableStream<Uint8Array>
): Promise<Buffer> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function readRawStore(
  createInitialStore: () => StoreData
): Promise<StoreData> {
  if (isBlobConfigured()) {
    try {
      const result = await withBlobAccessFallback((access) =>
        get(STORE_BLOB_PATH, { access, useCache: false })
      );
      if (!result || result.statusCode !== 200 || !result.stream) {
        const initial = createInitialStore();
        await writeRawStore(initial);
        return initial;
      }
      const encryptedBuf = await streamToBuffer(result.stream);
      const json = decryptStoreJson(encryptedBuf);
      return JSON.parse(json) as StoreData;
    } catch (err) {
      if (err instanceof BlobNotFoundError) {
        const initial = createInitialStore();
        await writeRawStore(initial);
        return initial;
      }
      throw err;
    }
  }

  const dataDir = getLocalDataDir();
  const storeFile = path.join(dataDir, "store.json");
  try {
    const raw = await fs.readFile(storeFile, "utf8");
    return JSON.parse(raw) as StoreData;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      const initial = createInitialStore();
      await writeRawStore(initial);
      return initial;
    }
    throw err;
  }
}

export async function writeRawStore(data: StoreData): Promise<void> {
  const json = JSON.stringify(data);
  if (isBlobConfigured()) {
    const encrypted = encryptStoreJson(json);
    await withBlobAccessFallback((access) =>
      put(STORE_BLOB_PATH, encrypted, {
        access,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/octet-stream",
      })
    );
    return;
  }

  const dataDir = getLocalDataDir();
  await fs.mkdir(dataDir, { recursive: true });
  const storeFile = path.join(dataDir, "store.json");
  const tempFile = `${storeFile}.${randomUUID()}.tmp`;
  await fs.writeFile(tempFile, json, "utf8");
  await fs.rename(tempFile, storeFile);
}

let writeQueue: Promise<void> = Promise.resolve();

export async function mutateStore<T>(
  createInitialStore: () => StoreData,
  mutator: (draft: StoreData) => Promise<T> | T
): Promise<T> {
  let result!: T;
  let caughtError: unknown;
  let hasError = false;

  const run = writeQueue.then(async () => {
    try {
      const current = await readRawStore(createInitialStore);
      result = await mutator(current);
      await writeRawStore(current);
    } catch (err) {
      hasError = true;
      caughtError = err;
    }
  });

  writeQueue = run;
  await run;

  if (hasError) {
    throw caughtError;
  }
  return result;
}

function resolveValidatedExtension(
  originalFilename: string | undefined | null,
  contentType: string
): string {
  if (originalFilename && originalFilename.trim() !== "") {
    const normalized = originalFilename.replace(/\\/g, "/");
    const baseName = normalized.slice(normalized.lastIndexOf("/") + 1);
    const dotIndex = baseName.lastIndexOf(".");
    if (dotIndex > 0 && dotIndex < baseName.length - 1) {
      const ext = baseName.slice(dotIndex).toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        throw new BadRequestError(
          "対応していないファイル拡張子です（JPG, PNG, GIF, WebPのみ対応）"
        );
      }
      return ext;
    }
  }
  return CONTENT_TYPE_TO_EXTENSION[contentType];
}

export function validateSafeImageFilename(filename: string): void {
  if (
    !filename ||
    filename.trim() === "" ||
    filename.includes("/") ||
    filename.includes("\\") ||
    filename.includes("..")
  ) {
    throw new BadRequestError("不正な画像ファイル名です");
  }
}

export async function saveImageFile(params: {
  buffer: Buffer;
  originalFilename?: string | null;
  contentType?: string | null;
}): Promise<string> {
  const { buffer, originalFilename, contentType: rawContentType } = params;

  if (!buffer || buffer.byteLength === 0) {
    throw new BadRequestError("画像ファイルが選択されていません");
  }
  if (buffer.byteLength > MAX_IMAGE_SIZE_BYTES) {
    throw new BadRequestError("ファイルサイズは10MB以下にしてください");
  }

  const contentType = (rawContentType || "").toLowerCase().trim();
  if (!(contentType in CONTENT_TYPE_TO_EXTENSION)) {
    throw new BadRequestError(
      "対応していない画像形式です（JPG, PNG, GIF, WebPのみ対応）"
    );
  }

  const extension = resolveValidatedExtension(originalFilename, contentType);
  const filename = `${randomUUID()}${extension}`;

  if (isNotionConfigured()) {
    return uploadImageToNotion({
      buffer,
      filename,
      contentType,
    });
  }

  if (isBlobConfigured()) {
    await withBlobAccessFallback((access) =>
      put(`${PHOTO_BLOB_PREFIX}${filename}`, buffer, {
        access,
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType,
      })
    );
    return `/images/${filename}`;
  }

  const uploadRoot = path.resolve(getLocalDataDir(), "uploads");
  await fs.mkdir(uploadRoot, { recursive: true });
  const targetPath = path.resolve(uploadRoot, filename);
  if (!targetPath.startsWith(uploadRoot + path.sep)) {
    throw new BadRequestError("不正なファイルパスです");
  }
  await fs.writeFile(targetPath, buffer);
  return `/images/${filename}`;
}

export async function readImageFile(
  filename: string
): Promise<{ buffer: Buffer; contentType: string } | null> {
  validateSafeImageFilename(filename);

  const dotIdx = filename.lastIndexOf(".");
  const ext = dotIdx >= 0 ? filename.slice(dotIdx).toLowerCase() : ".jpg";
  const contentType = EXTENSION_TO_CONTENT_TYPE[ext] || "image/jpeg";

  if (isBlobConfigured()) {
    try {
      const res = await withBlobAccessFallback((access) =>
        get(`${PHOTO_BLOB_PREFIX}${filename}`, { access })
      );
      if (!res || res.statusCode !== 200 || !res.stream) {
        return null;
      }
      const buffer = await streamToBuffer(res.stream);
      return { buffer, contentType: res.blob.contentType || contentType };
    } catch (err) {
      if (err instanceof BlobNotFoundError) {
        return null;
      }
      throw err;
    }
  }

  const uploadRoot = path.resolve(getLocalDataDir(), "uploads");
  const targetPath = path.resolve(uploadRoot, filename);
  if (!targetPath.startsWith(uploadRoot + path.sep)) {
    throw new BadRequestError("不正なファイルパスです");
  }

  try {
    const stat = await fs.stat(targetPath);
    if (!stat.isFile()) return null;
    const buffer = await fs.readFile(targetPath);
    return { buffer, contentType };
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === "ENOENT") {
      return null;
    }
    throw err;
  }
}

export async function deleteImageByPhotoUrl(photoUrl: string): Promise<void> {
  if (!photoUrl || !photoUrl.startsWith("/images/")) {
    return;
  }
  const filename = photoUrl.slice("/images/".length);
  validateSafeImageFilename(filename);

  if (isBlobConfigured()) {
    try {
      await del(`${PHOTO_BLOB_PREFIX}${filename}`);
    } catch {
      // Ignore missing blob on cleanup
    }
    return;
  }

  const uploadRoot = path.resolve(getLocalDataDir(), "uploads");
  const targetPath = path.resolve(uploadRoot, filename);
  if (!targetPath.startsWith(uploadRoot + path.sep)) {
    throw new BadRequestError("不正な画像パスです");
  }
  await fs.rm(targetPath, { force: true });
}
