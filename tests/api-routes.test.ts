import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionToken } from "@/lib/crypto";

let mockSessionCookie: string | undefined;

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "kurashi_session" && mockSessionCookie
        ? { name, value: mockSessionCookie }
        : undefined,
  }),
}));

import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as registerPost } from "@/app/api/auth/register/route";
import { GET as popularCategoriesGet } from "@/app/api/discovery/popular-categories/route";
import { GET as recentItemsGet } from "@/app/api/discovery/recent/route";
import { DELETE as itemDelete, GET as itemGet, PUT as itemPut } from "@/app/api/items/[id]/route";
import { POST as importSeedPost } from "@/app/api/items/import-seed/route";
import { GET as itemsGet, POST as itemsPost } from "@/app/api/items/route";
import { POST as uploadImagePost } from "@/app/api/items/upload-image/route";
import { POST as usageLogsPost } from "@/app/api/usage-logs/route";
import { GET as imageGet } from "@/app/images/[filename]/route";

describe("Route Handlers end-to-end", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "kurashi-api-test-"));
    process.env.KURASHI_DATA_DIR = tempDir;
    process.env.AUTH_SECRET = "test-api-route-secret-2026";
    delete process.env.BLOB_READ_WRITE_TOKEN;
    mockSessionCookie = undefined;
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("rejects unauthenticated access to API and /images/* and blocks cross-origin CSRF", async () => {
    const unauthItems = await itemsGet(new Request("http://localhost:3000/api/items"));
    expect(unauthItems.status).toBe(401);

    const unauthImage = await imageGet(
      new Request("http://localhost:3000/images/test.png"),
      { params: Promise.resolve({ filename: "test.png" }) }
    );
    expect(unauthImage.status).toBe(401);

    const csrfLogin = await loginPost(
      new Request("https://kurashi-no-tana.vercel.app/api/auth/login", {
        method: "POST",
        headers: {
          host: "kurashi-no-tana.vercel.app",
          origin: "https://attacker.example.com",
          "content-type": "application/json",
        },
        body: JSON.stringify({ email: "demo@example.com", password: "password123" }),
      })
    );
    expect(csrfLogin.status).toBe(403);
  });

  it("handles register, login, upload image, CRUD, usage logs, discovery, and seed import", async () => {
    const regRes = await registerPost(
      new Request("http://localhost:3000/api/auth/register", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-requested-with": "kurashi",
        },
        body: JSON.stringify({
          name: "花子",
          email: "hanako@example.com",
          password: "password123",
        }),
      })
    );
    expect(regRes.status).toBe(201);
    const regBody = await regRes.json();
    expect(regBody.user.email).toBe("hanako@example.com");

    const loginRes = await loginPost(
      new Request("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-requested-with": "kurashi",
        },
        body: JSON.stringify({
          email: "hanako@example.com",
          password: "password123",
        }),
      })
    );
    expect(loginRes.status).toBe(200);
    expect(loginRes.headers.get("set-cookie")).toContain("kurashi_session=");

    mockSessionCookie = createSessionToken(regBody.user);

    // Upload image via multipart form data
    const form = new FormData();
    form.set(
      "file",
      new File([new Uint8Array([137, 80, 78, 71])], "plate.png", {
        type: "image/png",
      })
    );
    const uploadRes = await uploadImagePost(
      new Request("http://localhost:3000/api/items/upload-image", {
        method: "POST",
        headers: { "x-requested-with": "kurashi" },
        body: form,
      })
    );
    expect(uploadRes.status).toBe(200);
    const { url: photoUrl } = await uploadRes.json();
    expect(photoUrl).toMatch(/^\/images\/.+\.png$/);

    // Fetch uploaded image through authenticated route
    const filename = photoUrl.slice("/images/".length);
    const imgRes = await imageGet(
      new Request(`http://localhost:3000${photoUrl}`),
      { params: Promise.resolve({ filename }) }
    );
    expect(imgRes.status).toBe(200);
    expect(imgRes.headers.get("content-type")).toBe("image/png");

    // Create item
    const createRes = await itemsPost(
      new Request("http://localhost:3000/api/items", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-requested-with": "kurashi",
        },
        body: JSON.stringify({
          name: "備前焼 マグ",
          category: "マグカップ",
          price: 3200,
          photoUrls: [photoUrl],
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();

    // Record usage
    const logRes = await usageLogsPost(
      new Request("http://localhost:3000/api/usage-logs", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-requested-with": "kurashi",
        },
        body: JSON.stringify({ itemId: created.id, usageScene: "朝食" }),
      })
    );
    expect(logRes.status).toBe(201);

    // Update item
    const putRes = await itemPut(
      new Request(`http://localhost:3000/api/items/${created.id}`, {
        method: "PUT",
        headers: {
          "content-type": "application/json",
          "x-requested-with": "kurashi",
        },
        body: JSON.stringify({
          name: "備前焼 マグ（大）",
          category: "マグカップ",
          price: 0,
        }),
      }),
      { params: Promise.resolve({ id: String(created.id) }) }
    );
    expect(putRes.status).toBe(200);
    const updated = await putRes.json();
    expect(updated.price).toBe(0);
    expect(updated.usageCount).toBe(1);

    // Discovery endpoints
    const recentRes = await recentItemsGet(
      new Request("http://localhost:3000/api/discovery/recent?limit=5")
    );
    expect(recentRes.status).toBe(200);

    const badRecentRes = await recentItemsGet(
      new Request("http://localhost:3000/api/discovery/recent?limit=-5")
    );
    expect(badRecentRes.status).toBe(400);

    const popRes = await popularCategoriesGet(
      new Request("http://localhost:3000/api/discovery/popular-categories?limit=5")
    );
    expect(popRes.status).toBe(200);

    // Delete item
    const delRes = await itemDelete(
      new Request(`http://localhost:3000/api/items/${created.id}`, {
        method: "DELETE",
        headers: { "x-requested-with": "kurashi" },
      }),
      { params: Promise.resolve({ id: String(created.id) }) }
    );
    expect(delRes.status).toBe(204);

    const getDeleted = await itemGet(
      new Request(`http://localhost:3000/api/items/${created.id}`),
      { params: Promise.resolve({ id: String(created.id) }) }
    );
    expect(getDeleted.status).toBe(404);

    // Import 84 seed items
    const importRes = await importSeedPost(
      new Request("http://localhost:3000/api/items/import-seed", {
        method: "POST",
        headers: { "x-requested-with": "kurashi" },
      })
    );
    expect(importRes.status).toBe(201);
    const importBody = await importRes.json();
    expect(importBody.importedCount).toBe(84);
  });
});
