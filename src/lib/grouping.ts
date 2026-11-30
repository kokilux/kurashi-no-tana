import type { Item, SortOption } from "./types";

export type GroupByOption =
  | "none"
  | "category"
  | "location"
  | "region_area"
  | "purchase_month"
  | "purchase_year"
  | "maker";

export const UNSET_VALUE = "__unset__";

export interface ShelfFilterState {
  query: string;
  category: string; // "all" or specific category/tag
  location: string; // "all", UNSET_VALUE, "area:<AreaName>", or exact salesLocation
  purchaseYear: string; // "all", UNSET_VALUE, or "YYYY"
  dateFrom: string; // "" or "YYYY-MM-DD"
  dateTo: string; // "" or "YYYY-MM-DD"
  hasPhotoOnly: boolean;
  selectShopOnly: boolean;
  giftOnly: boolean;
  unusedOnly: boolean;
}

export interface ItemGroup {
  key: string;
  label: string;
  sublabel?: string;
  items: Item[];
  totalPrice: number;
  pricedCount: number;
}

interface PrefectureMeta {
  code: number;
  area: string;
  aliases: string[];
}

const PREFECTURES: PrefectureMeta[] = [
  { code: 1, area: "北海道・東北", aliases: ["北海道"] },
  { code: 2, area: "北海道・東北", aliases: ["青森県", "青森"] },
  { code: 3, area: "北海道・東北", aliases: ["岩手県", "岩手"] },
  { code: 4, area: "北海道・東北", aliases: ["宮城県", "宮城"] },
  { code: 5, area: "北海道・東北", aliases: ["秋田県", "秋田"] },
  { code: 6, area: "北海道・東北", aliases: ["山形県", "山形"] },
  { code: 7, area: "北海道・東北", aliases: ["福島県", "福島"] },
  { code: 8, area: "関東", aliases: ["茨城県", "茨城"] },
  { code: 9, area: "関東", aliases: ["栃木県", "栃木"] },
  { code: 10, area: "関東", aliases: ["群馬県", "群馬"] },
  { code: 11, area: "関東", aliases: ["埼玉県", "埼玉"] },
  { code: 12, area: "関東", aliases: ["千葉県", "千葉"] },
  { code: 13, area: "関東", aliases: ["東京都", "東京"] },
  { code: 14, area: "関東", aliases: ["神奈川県", "神奈川"] },
  { code: 15, area: "中部・北陸", aliases: ["新潟県", "新潟"] },
  { code: 16, area: "中部・北陸", aliases: ["富山県", "富山"] },
  { code: 17, area: "中部・北陸", aliases: ["石川県", "石川"] },
  { code: 18, area: "中部・北陸", aliases: ["福井県", "福井"] },
  { code: 19, area: "中部・北陸", aliases: ["山梨県", "山梨"] },
  { code: 20, area: "中部・北陸", aliases: ["長野県", "長野"] },
  { code: 21, area: "中部・北陸", aliases: ["岐阜県", "岐阜"] },
  { code: 22, area: "中部・北陸", aliases: ["静岡県", "静岡"] },
  { code: 23, area: "中部・北陸", aliases: ["愛知県", "愛知"] },
  { code: 24, area: "近畿", aliases: ["三重県", "三重"] },
  { code: 25, area: "近畿", aliases: ["滋賀県", "滋賀"] },
  { code: 26, area: "近畿", aliases: ["京都府", "京都"] },
  { code: 27, area: "近畿", aliases: ["大阪府", "大阪"] },
  { code: 28, area: "近畿", aliases: ["兵庫県", "兵庫"] },
  { code: 29, area: "近畿", aliases: ["奈良県", "奈良"] },
  { code: 30, area: "近畿", aliases: ["和歌山県", "和歌山"] },
  { code: 31, area: "中国・四国", aliases: ["鳥取県", "鳥取"] },
  { code: 32, area: "中国・四国", aliases: ["島根県", "島根"] },
  { code: 33, area: "中国・四国", aliases: ["岡山県", "岡山"] },
  { code: 34, area: "中国・四国", aliases: ["広島県", "広島"] },
  { code: 35, area: "中国・四国", aliases: ["山口県", "山口"] },
  { code: 36, area: "中国・四国", aliases: ["徳島県", "徳島"] },
  { code: 37, area: "中国・四国", aliases: ["香川県", "香川"] },
  { code: 38, area: "中国・四国", aliases: ["愛媛県", "愛媛"] },
  { code: 39, area: "中国・四国", aliases: ["高知県", "高知"] },
  { code: 40, area: "九州・沖縄", aliases: ["福岡県", "福岡"] },
  { code: 41, area: "九州・沖縄", aliases: ["佐賀県", "佐賀"] },
  { code: 42, area: "九州・沖縄", aliases: ["長崎県", "長崎"] },
  { code: 43, area: "九州・沖縄", aliases: ["熊本県", "熊本"] },
  { code: 44, area: "九州・沖縄", aliases: ["大分県", "大分"] },
  { code: 45, area: "九州・沖縄", aliases: ["宮崎県", "宮崎"] },
  { code: 46, area: "九州・沖縄", aliases: ["鹿児島県", "鹿児島"] },
  { code: 47, area: "九州・沖縄", aliases: ["沖縄県", "沖縄"] },
];

export const REGION_AREA_ORDER = [
  "北海道・東北",
  "関東",
  "中部・北陸",
  "近畿",
  "中国・四国",
  "九州・沖縄",
  "海外・その他",
] as const;

function findPrefectureMeta(location: string | null | undefined): PrefectureMeta | null {
  if (!location) return null;
  const trimmed = location.trim();
  if (!trimmed) return null;

  for (const pref of PREFECTURES) {
    for (const alias of pref.aliases) {
      if (trimmed === alias || trimmed.startsWith(alias)) {
        return pref;
      }
    }
  }
  return null;
}

export function getLocationArea(location: string | null | undefined): string {
  if (!location || !location.trim()) return "地域未設定";
  const pref = findPrefectureMeta(location);
  return pref ? pref.area : "海外・その他";
}

export function getLocationGeoOrder(location: string | null | undefined): number {
  if (!location || !location.trim()) return 999;
  const pref = findPrefectureMeta(location);
  return pref ? pref.code : 500;
}

export function compareLocationsGeographically(a: string, b: string): number {
  const orderA = getLocationGeoOrder(a);
  const orderB = getLocationGeoOrder(b);
  if (orderA !== orderB) return orderA - orderB;
  return a.localeCompare(b, "ja");
}

export function extractPurchaseYear(item: Item): string | null {
  if (!item.purchaseDate) return null;
  const m = item.purchaseDate.match(/^(\d{4})/);
  return m ? m[1] : null;
}

export function extractPurchaseYearMonth(item: Item): string | null {
  if (!item.purchaseDate) return null;
  const m = item.purchaseDate.match(/^(\d{4})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}` : null;
}

export function formatYearMonthLabel(ym: string): string {
  const m = ym.match(/^(\d{4})-(\d{2})$/);
  if (!m) return ym;
  return `${m[1]}年${Number.parseInt(m[2], 10)}月`;
}

export function matchesItemCategoryFilter(item: Item, category: string): boolean {
  if (!category || category === "all") return true;
  if (item.category === category) return true;
  return Array.isArray(item.tags) && item.tags.includes(category);
}

export function filterShelfItems(
  items: Item[],
  filters: ShelfFilterState
): Item[] {
  const q = filters.query.trim().toLowerCase();

  return items.filter((item) => {
    // 1. Category / Tag
    if (!matchesItemCategoryFilter(item, filters.category)) {
      return false;
    }

    // 2. Location / Area
    if (filters.location && filters.location !== "all") {
      if (filters.location === UNSET_VALUE) {
        if (item.salesLocation && item.salesLocation.trim()) return false;
      } else if (filters.location.startsWith("area:")) {
        const targetArea = filters.location.slice("area:".length);
        if (getLocationArea(item.salesLocation) !== targetArea) return false;
      } else {
        if ((item.salesLocation?.trim() ?? "") !== filters.location) return false;
      }
    }

    // 3. Purchase Year
    if (filters.purchaseYear && filters.purchaseYear !== "all") {
      const y = extractPurchaseYear(item);
      if (filters.purchaseYear === UNSET_VALUE) {
        if (y !== null) return false;
      } else if (y !== filters.purchaseYear) {
        return false;
      }
    }

    // 4. Purchase Date Range (dateFrom / dateTo)
    if (filters.dateFrom) {
      if (!item.purchaseDate || item.purchaseDate < filters.dateFrom) {
        return false;
      }
    }
    if (filters.dateTo) {
      if (!item.purchaseDate || item.purchaseDate > filters.dateTo) {
        return false;
      }
    }

    // 5. Quick toggles
    if (filters.hasPhotoOnly && item.photoUrls.length === 0) {
      return false;
    }
    if (filters.selectShopOnly && !item.isSelectShop) {
      return false;
    }
    if (filters.giftOnly && !(item.giftInfo && item.giftInfo.trim())) {
      return false;
    }
    if (filters.unusedOnly && item.usageCount > 0) {
      return false;
    }

    // 6. Keyword search
    if (q) {
      const matched = [
        item.name,
        item.category,
        ...(item.tags ?? []),
        item.salesLocation,
        item.maker,
        item.giftInfo,
        item.purchaseDate,
        item.memo,
      ]
        .filter(Boolean)
        .some((val) => val!.toLowerCase().includes(q));
      if (!matched) return false;
    }

    return true;
  });
}

export function sortShelfItems(items: Item[], sort: SortOption): Item[] {
  const list = [...items];
  switch (sort) {
    case "purchase_desc":
      return list.sort((a, b) => {
        if (a.purchaseDate && b.purchaseDate) {
          const cmp = b.purchaseDate.localeCompare(a.purchaseDate);
          if (cmp !== 0) return cmp;
        } else if (a.purchaseDate && !b.purchaseDate) {
          return -1;
        } else if (!a.purchaseDate && b.purchaseDate) {
          return 1;
        }
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
    case "purchase_asc":
      return list.sort((a, b) => {
        if (a.purchaseDate && b.purchaseDate) {
          const cmp = a.purchaseDate.localeCompare(b.purchaseDate);
          if (cmp !== 0) return cmp;
        } else if (a.purchaseDate && !b.purchaseDate) {
          return -1;
        } else if (!a.purchaseDate && b.purchaseDate) {
          return 1;
        }
        return (
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      });
    case "oldest":
      return list.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    case "usage_desc":
      return list.sort(
        (a, b) =>
          b.usageCount - a.usageCount ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    case "price_desc":
      return list.sort((a, b) => (b.price ?? -1) - (a.price ?? -1));
    case "price_asc":
      return list.sort(
        (a, b) =>
          (a.price ?? Number.MAX_SAFE_INTEGER) -
          (b.price ?? Number.MAX_SAFE_INTEGER)
      );
    case "newest":
    default:
      return list.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }
}

function createGroupSummary(
  key: string,
  label: string,
  items: Item[],
  sublabel?: string
): ItemGroup {
  let totalPrice = 0;
  let pricedCount = 0;
  for (const item of items) {
    if (item.price !== null && item.price !== undefined) {
      totalPrice += item.price;
      pricedCount++;
    }
  }
  return { key, label, sublabel, items, totalPrice, pricedCount };
}

export function groupShelfItems(
  items: Item[],
  groupBy: GroupByOption
): ItemGroup[] {
  if (groupBy === "none") {
    return [createGroupSummary("all", "すべて", items)];
  }

  const map = new Map<string, Item[]>();

  for (const item of items) {
    let key: string;
    switch (groupBy) {
      case "category":
        key = item.category?.trim() || "未分類";
        break;
      case "location":
        key = item.salesLocation?.trim() || UNSET_VALUE;
        break;
      case "region_area":
        key = item.salesLocation?.trim()
          ? getLocationArea(item.salesLocation)
          : UNSET_VALUE;
        break;
      case "purchase_month":
        key = extractPurchaseYearMonth(item) || UNSET_VALUE;
        break;
      case "purchase_year":
        key = extractPurchaseYear(item) || UNSET_VALUE;
        break;
      case "maker":
        key = item.maker?.trim() || UNSET_VALUE;
        break;
    }

    const bucket = map.get(key);
    if (bucket) {
      bucket.push(item);
    } else {
      map.set(key, [item]);
    }
  }

  const keys = Array.from(map.keys());

  keys.sort((a, b) => {
    if (a === UNSET_VALUE) return 1;
    if (b === UNSET_VALUE) return -1;

    switch (groupBy) {
      case "location":
        return compareLocationsGeographically(a, b);
      case "region_area": {
        const idxA = REGION_AREA_ORDER.indexOf(
          a as (typeof REGION_AREA_ORDER)[number]
        );
        const idxB = REGION_AREA_ORDER.indexOf(
          b as (typeof REGION_AREA_ORDER)[number]
        );
        return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
      }
      case "purchase_month":
      case "purchase_year":
        // Newest year/month first
        return b.localeCompare(a);
      case "category":
      case "maker": {
        // Count descending, then Japanese alphabetical
        const countDiff = (map.get(b)?.length ?? 0) - (map.get(a)?.length ?? 0);
        if (countDiff !== 0) return countDiff;
        return a.localeCompare(b, "ja");
      }
    }
  });

  return keys.map((key) => {
    const bucket = map.get(key)!;
    let label = key;
    let sublabel: string | undefined;

    if (key === UNSET_VALUE) {
      switch (groupBy) {
        case "location":
        case "region_area":
          label = "購入地域未設定";
          break;
        case "purchase_month":
        case "purchase_year":
          label = "購入日未設定";
          break;
        case "maker":
          label = "窯元・作り手未設定";
          break;
        default:
          label = "未設定";
      }
    } else if (groupBy === "purchase_month") {
      label = formatYearMonthLabel(key);
    } else if (groupBy === "purchase_year") {
      label = `${key}年`;
    } else if (groupBy === "location") {
      const area = getLocationArea(key);
      if (area !== "地域未設定") {
        sublabel = area;
      }
    }

    return createGroupSummary(key, label, bucket, sublabel);
  });
}
