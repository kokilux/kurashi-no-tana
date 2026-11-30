import { describe, expect, it } from "vitest";
import {
  filterShelfItems,
  groupShelfItems,
  type ShelfFilterState,
  sortShelfItems,
  UNSET_VALUE,
} from "@/lib/grouping";
import type { Item } from "@/lib/types";

const BASE_FILTERS: ShelfFilterState = {
  query: "",
  category: "all",
  location: "all",
  purchaseYear: "all",
  dateFrom: "",
  dateTo: "",
  hasPhotoOnly: false,
  selectShopOnly: false,
  giftOnly: false,
  unusedOnly: false,
};

function makeItem(partial: Partial<Item> & { id: string; name: string }): Item {
  return {
    id: partial.id,
    userId: 1,
    name: partial.name,
    category: partial.category ?? "丸皿",
    tags: partial.tags ?? [partial.category ?? "丸皿"],
    salesLocation: partial.salesLocation ?? null,
    price: partial.price ?? null,
    maker: partial.maker ?? null,
    purchaseDate: partial.purchaseDate ?? null,
    isSelectShop: partial.isSelectShop ?? false,
    giftInfo: partial.giftInfo ?? null,
    relatedUrl: partial.relatedUrl ?? null,
    notionUrl: null,
    memo: partial.memo ?? null,
    photoUrls: partial.photoUrls ?? [],
    usageCount: partial.usageCount ?? 0,
    createdAt: partial.createdAt ?? "2026-01-01T00:00:00.000Z",
    updatedAt: partial.updatedAt ?? "2026-01-01T00:00:00.000Z",
  };
}

describe("Shelf filtering, sorting, and grouping", () => {
  const sampleItems: Item[] = [
    makeItem({
      id: "1",
      name: "琉球ガラス グラス",
      category: "グラス",
      salesLocation: "沖縄県",
      price: 2200,
      maker: "奥原硝子製造所",
      purchaseDate: "2026-08-10",
      photoUrls: ["/api/notion-image/1/0"],
      usageCount: 5,
    }),
    makeItem({
      id: "2",
      name: "もののけ姫",
      category: "オルゴール",
      salesLocation: "北海道",
      price: 2530,
      maker: "函館オルゴール堂",
      purchaseDate: "2026-09-15",
      isSelectShop: false,
      usageCount: 0,
    }),
    makeItem({
      id: "3",
      name: "九谷焼 小皿",
      category: "小皿",
      tags: ["小皿", "焼き物"],
      salesLocation: "石川県",
      price: 1800,
      maker: "青郊窯",
      purchaseDate: "2025-11-20",
      isSelectShop: true,
      giftInfo: "誕生日プレゼント",
      usageCount: 2,
    }),
    makeItem({
      id: "4",
      name: "ロイヤルコペンハーゲン プレート",
      category: "丸皿",
      salesLocation: "デンマーク",
      price: 8800,
      purchaseDate: null,
      usageCount: 1,
    }),
    makeItem({
      id: "5",
      name: "木製カトラリー",
      category: "カトラリー",
      salesLocation: null,
      price: null,
      purchaseDate: null,
      usageCount: 0,
    }),
  ];

  it("filters by category/tags, location, regional area, purchase year, date range, and quick toggles", () => {
    expect(
      filterShelfItems(sampleItems, { ...BASE_FILTERS, category: "焼き物" }).map(
        (i) => i.id
      )
    ).toEqual(["3"]);

    expect(
      filterShelfItems(sampleItems, { ...BASE_FILTERS, location: "北海道" }).map(
        (i) => i.id
      )
    ).toEqual(["2"]);

    expect(
      filterShelfItems(sampleItems, {
        ...BASE_FILTERS,
        location: "area:九州・沖縄",
      }).map((i) => i.id)
    ).toEqual(["1"]);

    expect(
      filterShelfItems(sampleItems, {
        ...BASE_FILTERS,
        location: UNSET_VALUE,
      }).map((i) => i.id)
    ).toEqual(["5"]);

    expect(
      filterShelfItems(sampleItems, {
        ...BASE_FILTERS,
        purchaseYear: "2026",
      }).map((i) => i.id)
    ).toEqual(["1", "2"]);

    expect(
      filterShelfItems(sampleItems, {
        ...BASE_FILTERS,
        dateFrom: "2026-09-01",
        dateTo: "2026-09-30",
      }).map((i) => i.id)
    ).toEqual(["2"]);

    expect(
      filterShelfItems(sampleItems, { ...BASE_FILTERS, hasPhotoOnly: true }).map(
        (i) => i.id
      )
    ).toEqual(["1"]);

    expect(
      filterShelfItems(sampleItems, {
        ...BASE_FILTERS,
        selectShopOnly: true,
      }).map((i) => i.id)
    ).toEqual(["3"]);

    expect(
      filterShelfItems(sampleItems, { ...BASE_FILTERS, giftOnly: true }).map(
        (i) => i.id
      )
    ).toEqual(["3"]);

    expect(
      filterShelfItems(sampleItems, { ...BASE_FILTERS, unusedOnly: true }).map(
        (i) => i.id
      )
    ).toEqual(["2", "5"]);
  });

  it("sorts by purchase date newest/oldest placing unset dates last", () => {
    expect(
      sortShelfItems(sampleItems, "purchase_desc").map((i) => i.id)
    ).toEqual(["2", "1", "3", "4", "5"]);

    expect(
      sortShelfItems(sampleItems, "purchase_asc").map((i) => i.id)
    ).toEqual(["3", "1", "2", "4", "5"]);
  });

  it("groups geographically by location & area, and chronologically by purchase month/year", () => {
    const byLoc = groupShelfItems(sampleItems, "location");
    expect(byLoc.map((g) => g.label)).toEqual([
      "北海道",
      "石川県",
      "沖縄県",
      "デンマーク",
      "購入地域未設定",
    ]);
    expect(byLoc[0].totalPrice).toBe(2530);

    const byArea = groupShelfItems(sampleItems, "region_area");
    expect(byArea.map((g) => g.label)).toEqual([
      "北海道・東北",
      "中部・北陸",
      "九州・沖縄",
      "海外・その他",
      "購入地域未設定",
    ]);

    const byMonth = groupShelfItems(sampleItems, "purchase_month");
    expect(byMonth.map((g) => g.label)).toEqual([
      "2026年9月",
      "2026年8月",
      "2025年11月",
      "購入日未設定",
    ]);

    const byYear = groupShelfItems(sampleItems, "purchase_year");
    expect(byYear.map((g) => g.label)).toEqual([
      "2026年",
      "2025年",
      "購入日未設定",
    ]);
    expect(byYear[0].items).toHaveLength(2);
    expect(byYear[0].totalPrice).toBe(4730);
  });
});
