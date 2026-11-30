import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  normalizeNotionUuid,
  readNotionPageImage,
  resetNotionInternalStateForTests,
} from "@/lib/notion";
import {
  authenticateUser,
  createItem,
  createUsageLog,
  deleteItem,
  getAvailableCategories,
  listItemUsageLogs,
  listUserItems,
  registerUser,
  updateItem,
} from "@/lib/service";
import { saveImageFile } from "@/lib/storage";
import { ForbiddenError } from "@/lib/types";

describe("Notion database integration adapter", () => {
  const originalFetch = globalThis.fetch;

  const mockSchemaProperties: Record<string, Record<string, unknown>> = {
    Name: { id: "title", name: "Name", type: "title", title: {} },
    販売地: {
      id: "loc",
      name: "販売地",
      type: "select",
      select: { options: [{ name: "北海道" }] },
    },
    値段: { id: "price", name: "値段", type: "number", number: {} },
    窯元: { id: "maker", name: "窯元", type: "rich_text", rich_text: {} },
    種類: {
      id: "kind",
      name: "種類",
      type: "multi_select",
      multi_select: { options: [{ name: "オルゴール" }, { name: "丸皿" }] },
    },
    Date: { id: "date", name: "Date", type: "date", date: {} },
    "Files & media": {
      id: "files",
      name: "Files & media",
      type: "files",
      files: {},
    },
    セレクトショップ: {
      id: "shop",
      name: "セレクトショップ",
      type: "checkbox",
      checkbox: {},
    },
    プレゼント: { id: "gift", name: "プレゼント", type: "rich_text", rich_text: {} },
    関連リンク: { id: "link", name: "関連リンク", type: "url", url: {} },
  };

  let pagesStore: Array<Record<string, unknown>> = [];

  beforeEach(() => {
    resetNotionInternalStateForTests();
    process.env.NOTION_API_KEY = "ntn_test_secret_token";
    process.env.NOTION_DATABASE_ID =
      "https://app.notion.com/p/00ead7a1c0c24277bfbaf76ede619118?v=9a6d6b8f46d84ef7bd85fe2326e33ee5";
    process.env.APP_LOGIN_EMAIL = "owner@example.com";
    process.env.APP_LOGIN_PASSWORD = "owner-secret-password";

    pagesStore = [
      {
        id: "11111111-2222-3333-4444-555555555555",
        url: "https://www.notion.so/11111111222233334444555555555555",
        archived: false,
        in_trash: false,
        created_time: "2026-09-15T10:00:00.000Z",
        last_edited_time: "2026-09-15T10:00:00.000Z",
        cover: null,
        properties: {
          Name: {
            type: "title",
            title: [{ plain_text: "もののけ姫" }],
          },
          販売地: {
            type: "select",
            select: { name: "北海道" },
          },
          値段: {
            type: "number",
            number: 2530,
          },
          窯元: {
            type: "rich_text",
            rich_text: [{ plain_text: "函館オルゴール堂" }],
          },
          種類: {
            type: "multi_select",
            multi_select: [{ name: "オルゴール" }],
          },
          Date: {
            type: "date",
            date: { start: "2026-09-15" },
          },
          "Files & media": {
            type: "files",
            files: [
              {
                name: "musicbox.jpg",
                type: "file",
                file: { url: "https://s3.notion.mock/musicbox.jpg" },
              },
            ],
          },
          セレクトショップ: {
            type: "checkbox",
            checkbox: false,
          },
          プレゼント: {
            type: "rich_text",
            rich_text: [],
          },
          関連リンク: {
            type: "url",
            url: null,
          },
        },
      },
    ];

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = (init?.method || "GET").toUpperCase();

      if (url === "https://s3.notion.mock/musicbox.jpg") {
        return new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
          status: 200,
          headers: { "content-type": "image/jpeg" },
        });
      }

      if (
        url.endsWith("/databases/00ead7a1-c0c2-4277-bfba-f76ede619118") &&
        method === "GET"
      ) {
        return Response.json({
          id: "00ead7a1-c0c2-4277-bfba-f76ede619118",
          data_sources: [{ id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee" }],
        });
      }

      if (
        url.endsWith("/data_sources/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee") &&
        method === "GET"
      ) {
        return Response.json({
          id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
          properties: mockSchemaProperties,
        });
      }

      if (
        url.endsWith("/data_sources/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee") &&
        method === "PATCH"
      ) {
        const body = JSON.parse(String(init?.body || "{}"));
        for (const [key, val] of Object.entries(body.properties || {})) {
          const type = Object.keys(val as Record<string, unknown>)[0];
          mockSchemaProperties[key] = {
            id: key,
            name: key,
            type,
            ...(val as Record<string, unknown>),
          };
        }
        return Response.json({
          id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
          properties: mockSchemaProperties,
        });
      }

      if (
        url.endsWith(
          "/data_sources/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee/query"
        ) &&
        method === "POST"
      ) {
        return Response.json({
          results: pagesStore,
          has_more: false,
          next_cursor: null,
        });
      }

      if (url.endsWith("/file_uploads") && method === "POST") {
        return Response.json({
          id: "f1111111-2222-3333-4444-555555555555",
          status: "pending",
        });
      }

      if (
        url.endsWith(
          "/file_uploads/f1111111-2222-3333-4444-555555555555/send"
        ) &&
        method === "POST"
      ) {
        return Response.json({
          id: "f1111111-2222-3333-4444-555555555555",
          status: "uploaded",
        });
      }

      if (url.endsWith("/pages") && method === "POST") {
        const body = JSON.parse(String(init?.body || "{}"));
        const createdPage = {
          id: "22222222-3333-4444-5555-666666666666",
          url: "https://www.notion.so/22222222333344445555666666666666",
          archived: false,
          in_trash: false,
          created_time: "2026-11-30T03:00:00.000Z",
          last_edited_time: "2026-11-30T03:00:00.000Z",
          cover: null,
          properties: normalizeWrittenPropertiesForMock(body.properties),
        };
        pagesStore.unshift(createdPage);
        return Response.json(createdPage);
      }

      const pageMatch = url.match(/\/pages\/([0-9a-f-]+)$/);
      if (pageMatch) {
        const pageId = pageMatch[1];
        const target = pagesStore.find((p) => p.id === pageId);
        if (!target) {
          return Response.json({ code: "object_not_found" }, { status: 404 });
        }
        if (method === "GET") {
          return Response.json(target);
        }
        if (method === "PATCH") {
          const body = JSON.parse(String(init?.body || "{}"));
          if (body.archived !== undefined) {
            target.archived = body.archived;
          }
          if (body.properties) {
            const normalized = normalizeWrittenPropertiesForMock(
              body.properties
            );
            target.properties = {
              ...(target.properties as Record<string, unknown>),
              ...normalized,
            };
          }
          return Response.json(target);
        }
      }

      return Response.json({ error: `Unhandled ${method} ${url}` }, { status: 500 });
    }) as typeof fetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.NOTION_API_KEY;
    delete process.env.NOTION_DATABASE_ID;
    delete process.env.APP_LOGIN_EMAIL;
    delete process.env.APP_LOGIN_PASSWORD;
    resetNotionInternalStateForTests();
  });

  it("extracts Notion database UUID from full URLs and raw hex IDs", () => {
    expect(
      normalizeNotionUuid(
        "https://app.notion.com/p/00ead7a1c0c24277bfbaf76ede619118?v=9a6d6b8f46d84ef7bd85fe2326e33ee5"
      )
    ).toBe("00ead7a1-c0c2-4277-bfba-f76ede619118");
  });

  it("authenticates owner, blocks public registration, maps all Notion properties, uploads photos, logs usage, and proxies S3 images", async () => {
    await expect(
      registerUser({
        name: "Stranger",
        email: "stranger@example.com",
        password: "password123",
      })
    ).rejects.toBeInstanceOf(ForbiddenError);

    expect(await authenticateUser("wrong@example.com", "password123")).toBeNull();
    const owner = await authenticateUser(
      "OWNER@example.com",
      "owner-secret-password"
    );
    expect(owner).not.toBeNull();

    // Read existing Notion row ("もののけ姫")
    const items = await listUserItems(owner!.id);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: "11111111-2222-3333-4444-555555555555",
      name: "もののけ姫",
      category: "オルゴール",
      tags: ["オルゴール"],
      salesLocation: "北海道",
      price: 2530,
      maker: "函館オルゴール堂",
      purchaseDate: "2026-09-15",
      isSelectShop: false,
      photoUrls: [
        "/api/notion-image/11111111-2222-3333-4444-555555555555/0",
      ],
    });

    // Proxy S3 image without expiring
    const proxied = await readNotionPageImage(
      "11111111-2222-3333-4444-555555555555",
      "0"
    );
    expect(proxied?.contentType).toBe("image/jpeg");
    expect(proxied?.buffer.length).toBe(3);

    // Categories include Notion schema multi_select options
    const availCats = await getAvailableCategories(owner!.id);
    expect(availCats).toContain("オルゴール");

    // Upload new photo directly to Notion File Upload API + create item
    const uploadToken = await saveImageFile({
      buffer: Buffer.from([1, 2, 3]),
      originalFilename: "utsuwa.jpg",
      contentType: "image/jpeg",
    });
    expect(uploadToken).toMatch(/^notion-upload:/);

    const created = await createItem(owner!.id, {
      name: "九谷焼 豆皿",
      category: "豆皿",
      tags: ["豆皿", "焼き物"],
      salesLocation: "石川県",
      price: 1650,
      maker: "青郊窯",
      purchaseDate: "2026-11-30",
      isSelectShop: true,
      giftInfo: "友人より",
      relatedUrl: "https://example.com/kutani",
      memo: "醤油皿にぴったり",
      photoUrls: [uploadToken],
    });
    expect(created.name).toBe("九谷焼 豆皿");
    expect(created.isSelectShop).toBe(true);
    expect(created.giftInfo).toBe("友人より");
    expect(created.relatedUrl).toBe("https://example.com/kutani");
    expect(created.photoUrls).toEqual([
      "/api/notion-image/22222222-3333-4444-5555-666666666666/0",
    ]);

    // Record usage log onto Notion page
    await createUsageLog(owner!.id, {
      itemId: created.id,
      usageScene: "夕食",
    });
    const logs = await listItemUsageLogs(owner!.id, created.id);
    expect(logs).toHaveLength(1);
    expect(logs[0].usageScene).toBe("夕食");

    // Update item without touching unchanged photos
    const updated = await updateItem(owner!.id, created.id, {
      name: "九谷焼 豆皿（ペア）",
      category: "豆皿",
      price: 3300,
      photoUrls: created.photoUrls,
    });
    expect(updated.name).toBe("九谷焼 豆皿（ペア）");
    expect(updated.price).toBe(3300);

    // Delete (archive) item in Notion
    await deleteItem(owner!.id, created.id);
    const remaining = await listUserItems(owner!.id);
    expect(remaining).toHaveLength(1);
  });
});

function normalizeWrittenPropertiesForMock(
  written: Record<string, Record<string, unknown>>
): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [key, val] of Object.entries(written)) {
    const type = Object.keys(val)[0];
    out[key] = { type, ...val };
  }
  return out;
}
