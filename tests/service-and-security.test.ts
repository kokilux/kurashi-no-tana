import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { verifyMutationCsrf } from "@/lib/auth";
import {
  createSessionToken,
  decryptStoreJson,
  encryptStoreJson,
  verifySessionToken,
} from "@/lib/crypto";
import {
  authenticateUser,
  createItem,
  createUsageLog,
  deleteItem,
  getPopularCategories,
  getRecentItems,
  getUserItemById,
  importSeedItemsForUser,
  listItemUsageLogs,
  listUserItems,
  registerUser,
  updateItem,
} from "@/lib/service";
import {
  deleteImageByPhotoUrl,
  readImageFile,
  saveImageFile,
} from "@/lib/storage";
import {
  BadRequestError,
  DuplicateEmailError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/types";

describe("kurashi-no-tana Next.js + Vercel Blob service & security", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "kurashi-test-"));
    process.env.KURASHI_DATA_DIR = tempDir;
    process.env.AUTH_SECRET = "test-secret-for-vitest-suite-2026";
    delete process.env.BLOB_READ_WRITE_TOKEN;
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("encrypts and decrypts store JSON with AES-256-GCM and rejects tampering", () => {
    const original = JSON.stringify({ hello: "暮らしの棚", count: 84 });
    const encrypted = encryptStoreJson(original);
    expect(encrypted.toString("utf8")).not.toContain("暮らしの棚");
    expect(decryptStoreJson(encrypted)).toBe(original);

    const tampered = Buffer.from(encrypted);
    tampered[tampered.length - 1] ^= 0xff;
    expect(() => decryptStoreJson(tampered)).toThrow();
  });

  it("creates verifiable HMAC session tokens and rejects forged or expired tokens", () => {
    const token = createSessionToken({
      id: 1,
      email: "demo@example.com",
      name: "デモユーザー",
      role: "USER",
    });
    const verified = verifySessionToken(token);
    expect(verified).toEqual({
      id: 1,
      email: "demo@example.com",
      name: "デモユーザー",
      role: "USER",
    });

    expect(verifySessionToken(`${token}tampered`)).toBeNull();

    const expired = createSessionToken(
      { id: 1, email: "demo@example.com", name: "デモ", role: "USER" },
      -1000
    );
    expect(verifySessionToken(expired)).toBeNull();
  });

  it("seeds demo account with 84 items and enforces registration validation & case-insensitive uniqueness", async () => {
    const demo = await authenticateUser("DEMO@example.com", "password123");
    expect(demo).not.toBeNull();
    const demoItems = await listUserItems(demo!.id);
    expect(demoItems).toHaveLength(84);

    await expect(
      registerUser({ name: "太郎", email: "taro@example.com", password: "short" })
    ).rejects.toBeInstanceOf(BadRequestError);

    const alice = await registerUser({
      name: "  Alice  ",
      email: "  Alice@Example.COM ",
      password: "password123",
    });
    expect(alice.name).toBe("Alice");
    expect(alice.email).toBe("alice@example.com");

    await expect(
      registerUser({
        name: "Another",
        email: "ALICE@example.com",
        password: "password123",
      })
    ).rejects.toBeInstanceOf(DuplicateEmailError);
  });

  it("supports full item CRUD, usage logs, clearing optional fields, 1-click seed import, and cross-user isolation", async () => {
    const alice = await registerUser({
      name: "Alice",
      email: "alice@example.com",
      password: "password123",
    });
    const bob = await registerUser({
      name: "Bob",
      email: "bob@example.com",
      password: "password123",
    });

    const photoUrl = await saveImageFile({
      buffer: Buffer.from([1, 2, 3, 4]),
      originalFilename: "clipboard-blob",
      contentType: "image/png",
    });
    expect(photoUrl).toMatch(/^\/images\/.+\.png$/);

    const item = await createItem(alice.id, {
      name: "  信楽焼 プレート ",
      category: " 丸皿 ",
      salesLocation: "滋賀県",
      price: 2400,
      maker: "信楽窯",
      memo: "お気に入り",
      photoUrls: [photoUrl],
    });
    expect(item.name).toBe("信楽焼 プレート");
    expect(item.category).toBe("丸皿");

    // Record usage
    const log = await createUsageLog(alice.id, {
      itemId: item.id,
      usageScene: " 夕食 ",
    });
    expect(log.usageScene).toBe("夕食");

    const afterLog = await getUserItemById(alice.id, item.id);
    expect(afterLog?.usageCount).toBe(1);

    // Cross-user isolation
    expect(await getUserItemById(bob.id, item.id)).toBeNull();
    await expect(
      updateItem(bob.id, item.id, { name: "改ざん", category: "皿" })
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      createUsageLog(bob.id, { itemId: item.id, usageScene: "朝食" })
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteItem(bob.id, item.id)).rejects.toBeInstanceOf(
      NotFoundError
    );

    // Clear optional fields and set price to 0
    const updated = await updateItem(alice.id, item.id, {
      name: "信楽焼 大皿",
      category: "大皿",
      salesLocation: "",
      price: 0,
      maker: null,
      memo: "   ",
    });
    expect(updated.salesLocation).toBeNull();
    expect(updated.price).toBe(0);
    expect(updated.maker).toBeNull();
    expect(updated.memo).toBeNull();
    expect(updated.photoUrls).toEqual([photoUrl]);

    // Delete item that has usage logs and uploaded photo
    await deleteItem(alice.id, item.id);
    expect(await getUserItemById(alice.id, item.id)).toBeNull();
    await expect(listItemUsageLogs(alice.id, item.id)).rejects.toBeInstanceOf(
      NotFoundError
    );
    const filename = photoUrl.slice("/images/".length);
    expect(await readImageFile(filename)).toBeNull();

    // 1-click import of 84 items for Bob
    const imported = await importSeedItemsForUser(bob.id);
    expect(imported).toBe(84);
    expect((await getRecentItems(bob.id, 5)).length).toBe(5);
    expect((await getPopularCategories(bob.id, 3)).length).toBe(3);
  });

  it("blocks invalid image uploads, path traversal, negative limits, and cross-site mutations", async () => {
    await expect(
      saveImageFile({
        buffer: Buffer.from("<svg onload=alert(1)>"),
        originalFilename: "evil.svg",
        contentType: "image/svg+xml",
      })
    ).rejects.toBeInstanceOf(BadRequestError);

    await expect(
      saveImageFile({
        buffer: Buffer.from("<html></html>"),
        originalFilename: "evil.html",
        contentType: "image/jpeg",
      })
    ).rejects.toBeInstanceOf(BadRequestError);

    await expect(readImageFile("../secret.json")).rejects.toBeInstanceOf(
      BadRequestError
    );
    await expect(
      deleteImageByPhotoUrl("/images/../secret.json")
    ).rejects.toBeInstanceOf(BadRequestError);

    await expect(getRecentItems(1, -1)).rejects.toBeInstanceOf(BadRequestError);

    // CSRF checks
    const badReq = new Request("https://kurashi-no-tana.vercel.app/api/items", {
      method: "POST",
      headers: {
        host: "kurashi-no-tana.vercel.app",
        origin: "https://evil.example.com",
      },
    });
    expect(() => verifyMutationCsrf(badReq)).toThrow(ForbiddenError);

    const validHeaderReq = new Request(
      "https://kurashi-no-tana.vercel.app/api/items",
      {
        method: "POST",
        headers: { "x-requested-with": "kurashi" },
      }
    );
    expect(() => verifyMutationCsrf(validHeaderReq)).not.toThrow();
  });
});
