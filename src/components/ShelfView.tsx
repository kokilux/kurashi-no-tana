"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { apiHeaders } from "@/lib/client-image";
import {
  compareLocationsGeographically,
  extractPurchaseYear,
  filterShelfItems,
  type GroupByOption,
  getLocationArea,
  groupShelfItems,
  matchesItemCategoryFilter,
  REGION_AREA_ORDER,
  type ShelfFilterState,
  sortShelfItems,
  UNSET_VALUE,
} from "@/lib/grouping";
import type { StorageMode } from "@/lib/storage";
import type { Item, SortOption } from "@/lib/types";

const GROUP_OPTIONS: Array<{ value: GroupByOption; label: string }> = [
  { value: "none", label: "一覧" },
  { value: "category", label: "種類ごと" },
  { value: "location", label: "購入地域ごと" },
  { value: "region_area", label: "地方エリアごと" },
  { value: "purchase_month", label: "購入年月ごと" },
  { value: "purchase_year", label: "購入年ごと" },
  { value: "maker", label: "窯元ごと" },
];

interface ShelfViewProps {
  items: Item[];
  categories: string[];
  selectedCategory?: string;
  initialLocation?: string;
  initialYear?: string;
  initialGroupBy?: GroupByOption;
  initialSort?: SortOption;
  storageMode?: StorageMode;
}

function renderItemCard(item: Item) {
  const formattedPurchaseDate = item.purchaseDate
    ? item.purchaseDate.replace(/-/g, "/")
    : null;
  const submetaParts = [
    item.salesLocation,
    item.maker,
    formattedPurchaseDate,
  ].filter(Boolean);

  return (
    <div key={item.id} className="item-card">
      <Link href={`/items/${item.id}`}>
        {item.photoUrls.length === 0 ? (
          <div className="item-image-placeholder">
            <span>{item.category}</span>
            <span style={{ fontSize: "11px", opacity: 0.7 }}>No Image</span>
          </div>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.photoUrls[0]}
            alt={item.name}
            className="item-image"
            loading="lazy"
          />
        )}
        <div className="item-content">
          <h3 className="item-name">{item.name}</h3>
          <div className="item-submeta">
            {submetaParts.join(" · ") || "\u00A0"}
          </div>
          <div className="item-meta">
            <span className="item-category">{item.category}</span>
            <span className="usage-count">
              {item.price !== null
                ? `¥${item.price.toLocaleString("ja-JP")} · `
                : ""}
              {item.usageCount}回使用
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
}

export function ShelfView({
  items,
  categories,
  selectedCategory = "all",
  initialLocation = "all",
  initialYear = "all",
  initialGroupBy = "none",
  initialSort = "newest",
  storageMode,
}: ShelfViewProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(selectedCategory || "all");
  const [location, setLocation] = useState(initialLocation || "all");
  const [purchaseYear, setPurchaseYear] = useState(initialYear || "all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showDateRange, setShowDateRange] = useState(false);
  const [hasPhotoOnly, setHasPhotoOnly] = useState(false);
  const [selectShopOnly, setSelectShopOnly] = useState(false);
  const [giftOnly, setGiftOnly] = useState(false);
  const [unusedOnly, setUnusedOnly] = useState(false);

  const [groupBy, setGroupBy] = useState<GroupByOption>(initialGroupBy);
  const [sort, setSort] = useState<SortOption>(initialSort);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(
    {}
  );
  const [importing, setImporting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const isNotion = storageMode === "notion";

  // Available options & counts derived from all items
  const categoryStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cat of categories) counts.set(cat, 0);
    for (const item of items) {
      for (const cat of categories) {
        if (matchesItemCategoryFilter(item, cat)) {
          counts.set(cat, (counts.get(cat) ?? 0) + 1);
        }
      }
    }
    return categories.map((cat) => ({
      name: cat,
      count: counts.get(cat) ?? 0,
    }));
  }, [items, categories]);

  const locationOptions = useMemo(() => {
    const locCounts = new Map<string, number>();
    const areaCounts = new Map<string, number>();
    let unsetCount = 0;

    for (const item of items) {
      const loc = item.salesLocation?.trim();
      if (!loc) {
        unsetCount++;
      } else {
        locCounts.set(loc, (locCounts.get(loc) ?? 0) + 1);
        const area = getLocationArea(loc);
        areaCounts.set(area, (areaCounts.get(area) ?? 0) + 1);
      }
    }

    const sortedLocations = Array.from(locCounts.keys())
      .sort(compareLocationsGeographically)
      .map((name) => ({
        name,
        area: getLocationArea(name),
        count: locCounts.get(name) ?? 0,
      }));

    const areas = REGION_AREA_ORDER.filter((a) => (areaCounts.get(a) ?? 0) > 0).map(
      (name) => ({
        name,
        count: areaCounts.get(name) ?? 0,
      })
    );

    return { locations: sortedLocations, areas, unsetCount };
  }, [items]);

  const yearOptions = useMemo(() => {
    const counts = new Map<string, number>();
    let unsetCount = 0;
    for (const item of items) {
      const y = extractPurchaseYear(item);
      if (!y) {
        unsetCount++;
      } else {
        counts.set(y, (counts.get(y) ?? 0) + 1);
      }
    }
    const years = Array.from(counts.keys())
      .sort((a, b) => b.localeCompare(a))
      .map((year) => ({ year, count: counts.get(year) ?? 0 }));
    return { years, unsetCount };
  }, [items]);

  const filters: ShelfFilterState = useMemo(
    () => ({
      query,
      category,
      location,
      purchaseYear,
      dateFrom,
      dateTo,
      hasPhotoOnly,
      selectShopOnly,
      giftOnly,
      unusedOnly,
    }),
    [
      query,
      category,
      location,
      purchaseYear,
      dateFrom,
      dateTo,
      hasPhotoOnly,
      selectShopOnly,
      giftOnly,
      unusedOnly,
    ]
  );

  const hasActiveFilters =
    query.trim() !== "" ||
    category !== "all" ||
    location !== "all" ||
    purchaseYear !== "all" ||
    dateFrom !== "" ||
    dateTo !== "" ||
    hasPhotoOnly ||
    selectShopOnly ||
    giftOnly ||
    unusedOnly;

  const filteredAndSortedItems = useMemo(() => {
    const filtered = filterShelfItems(items, filters);
    return sortShelfItems(filtered, sort);
  }, [items, filters, sort]);

  const groups = useMemo(
    () => groupShelfItems(filteredAndSortedItems, groupBy),
    [filteredAndSortedItems, groupBy]
  );

  function resetFilters() {
    setQuery("");
    setCategory("all");
    setLocation("all");
    setPurchaseYear("all");
    setDateFrom("");
    setDateTo("");
    setHasPhotoOnly(false);
    setSelectShopOnly(false);
    setGiftOnly(false);
    setUnusedOnly(false);
  }

  function toggleGroupCollapse(key: string) {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function handleImportSeed() {
    if (
      !confirm(
        "初期コレクション（84件の器・暮らしの道具データ）をこのアカウントにインポートしますか？"
      )
    ) {
      return;
    }
    setImporting(true);
    try {
      const res = await fetch("/api/items/import-seed", {
        method: "POST",
        headers: apiHeaders(),
      });
      if (res.ok) {
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || "インポートに失敗しました");
      }
    } catch {
      alert("通信エラーが発生しました");
    } finally {
      setImporting(false);
    }
  }

  async function handleSyncNotion() {
    setSyncing(true);
    try {
      await fetch("/api/notion/sync", {
        method: "POST",
        headers: apiHeaders(),
      });
      router.refresh();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">マイ棚</h1>
          <p style={{ color: "var(--text-secondary)", fontSize: "14px" }}>
            {hasActiveFilters
              ? `全 ${items.length} 件中 ${filteredAndSortedItems.length} 件を表示`
              : `登録アイテム ${items.length} 件`}
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {isNotion && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleSyncNotion}
              disabled={syncing}
            >
              {syncing ? "同期中..." : "Notionと同期"}
            </button>
          )}
          {!isNotion && items.length === 0 && (
            <button
              type="button"
              className="btn btn-outline"
              onClick={handleImportSeed}
              disabled={importing}
            >
              {importing
                ? "インポート中..."
                : "初期コレクション（84件）を取り込む"}
            </button>
          )}
          <Link href="/items/new" className="btn btn-primary">
            ＋ アイテム登録
          </Link>
        </div>
      </div>

      {/* Search + Sort Row */}
      <div className="toolbar-row">
        <input
          type="search"
          className="search-input"
          placeholder="名前・種類・購入地域・窯元・プレゼント・メモで検索..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="sort-select"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortOption)}
          aria-label="並び替え"
        >
          <option value="newest">登録が新しい順</option>
          <option value="oldest">登録が古い順</option>
          <option value="purchase_desc">購入日が新しい順</option>
          <option value="purchase_asc">購入日が古い順</option>
          <option value="usage_desc">使用回数が多い順</option>
          <option value="price_desc">値段が高い順</option>
          <option value="price_asc">値段が安い順</option>
        </select>
      </div>

      {/* Grouping & Multi-Facet Filter Panel */}
      <div className="filter-panel">
        <div className="group-bar">
          <span className="control-label">グループ表示:</span>
          <div className="group-switcher" role="tablist" aria-label="グループ分け">
            {GROUP_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`group-pill ${groupBy === opt.value ? "active" : ""}`}
                onClick={() => {
                  setGroupBy(opt.value);
                  setCollapsedGroups({});
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="filter-controls-row">
          {/* Category Filter */}
          <div className="filter-field">
            <label className="control-label">種類（カテゴリ）</label>
            <select
              className="filter-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="種類で絞り込み"
            >
              <option value="all">すべての種類 ({items.length})</option>
              {categoryStats.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.count})
                </option>
              ))}
            </select>
          </div>

          {/* Purchase Region Filter */}
          <div className="filter-field">
            <label className="control-label">購入地域（販売地）</label>
            <select
              className="filter-select"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              aria-label="購入地域で絞り込み"
            >
              <option value="all">すべての地域 ({items.length})</option>
              {locationOptions.areas.length > 0 && (
                <optgroup label="地方エリアでまとめて絞り込む">
                  {locationOptions.areas.map((a) => (
                    <option key={`area:${a.name}`} value={`area:${a.name}`}>
                      {a.name}エリアすべて ({a.count})
                    </option>
                  ))}
                </optgroup>
              )}
              {locationOptions.locations.length > 0 && (
                <optgroup label="都道府県・国別">
                  {locationOptions.locations.map((loc) => (
                    <option key={loc.name} value={loc.name}>
                      {loc.name} ({loc.count})
                    </option>
                  ))}
                </optgroup>
              )}
              {locationOptions.unsetCount > 0 && (
                <option value={UNSET_VALUE}>
                  購入地域未設定 ({locationOptions.unsetCount})
                </option>
              )}
            </select>
          </div>

          {/* Purchase Year Filter */}
          <div className="filter-field">
            <label className="control-label">購入日（年）</label>
            <select
              className="filter-select"
              value={purchaseYear}
              onChange={(e) => setPurchaseYear(e.target.value)}
              aria-label="購入年で絞り込み"
            >
              <option value="all">すべての時期 ({items.length})</option>
              {yearOptions.years.map((y) => (
                <option key={y.year} value={y.year}>
                  {y.year}年 ({y.count})
                </option>
              ))}
              {yearOptions.unsetCount > 0 && (
                <option value={UNSET_VALUE}>
                  購入日未設定 ({yearOptions.unsetCount})
                </option>
              )}
            </select>
          </div>
        </div>

        {/* Quick Toggle Chips + Date Range Toggle */}
        <div className="quick-filters-row">
          <div className="quick-chips-wrap">
            <span className="control-label">こだわり条件:</span>
            <button
              type="button"
              className={`quick-chip ${hasPhotoOnly ? "active" : ""}`}
              onClick={() => setHasPhotoOnly((v) => !v)}
            >
              写真あり
            </button>
            <button
              type="button"
              className={`quick-chip ${selectShopOnly ? "active" : ""}`}
              onClick={() => setSelectShopOnly((v) => !v)}
            >
              セレクトショップ
            </button>
            <button
              type="button"
              className={`quick-chip ${giftOnly ? "active" : ""}`}
              onClick={() => setGiftOnly((v) => !v)}
            >
              プレゼント
            </button>
            <button
              type="button"
              className={`quick-chip ${unusedOnly ? "active" : ""}`}
              onClick={() => setUnusedOnly((v) => !v)}
            >
              未使用（0回）
            </button>
            <button
              type="button"
              className={`quick-chip ${
                showDateRange || dateFrom !== "" || dateTo !== "" ? "active" : ""
              }`}
              onClick={() => setShowDateRange((v) => !v)}
            >
              購入日の期間指定 {showDateRange ? "▲" : "▼"}
            </button>
          </div>

          {hasActiveFilters && (
            <button type="button" className="clear-btn" onClick={resetFilters}>
              絞り込みをクリア
            </button>
          )}
        </div>

        {(showDateRange || dateFrom !== "" || dateTo !== "") && (
          <div className="date-range-drawer">
            <span className="control-label">購入日の期間:</span>
            <input
              type="date"
              className="filter-date-input"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="購入日（開始）"
            />
            <span style={{ color: "var(--text-secondary)", fontSize: "13px" }}>
              〜
            </span>
            <input
              type="date"
              className="filter-date-input"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="購入日（終了）"
            />
            {(dateFrom || dateTo) && (
              <button
                type="button"
                className="clear-btn"
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
              >
                期間をリセット
              </button>
            )}
          </div>
        )}
      </div>

      {/* Category Quick Pill Tabs */}
      <div className="category-tabs">
        <button
          type="button"
          className={`category-tab ${category === "all" ? "active" : ""}`}
          style={{ cursor: "pointer" }}
          onClick={() => setCategory("all")}
        >
          すべて ({items.length})
        </button>
        {categoryStats.map((cat) => (
          <button
            key={cat.name}
            type="button"
            className={`category-tab ${category === cat.name ? "active" : ""}`}
            style={{ cursor: "pointer" }}
            onClick={() =>
              setCategory((prev) => (prev === cat.name ? "all" : cat.name))
            }
          >
            {cat.name} ({cat.count})
          </button>
        ))}
      </div>

      {hasActiveFilters && (
        <div className="active-summary-bar">
          <div>
            絞り込み結果: <strong>{filteredAndSortedItems.length}件</strong> / 全
            {items.length}件
          </div>
          <button type="button" className="clear-btn" onClick={resetFilters}>
            すべての条件をクリア
          </button>
        </div>
      )}

      {filteredAndSortedItems.length === 0 ? (
        <div className="empty-state">
          <h2>該当するアイテムがありません</h2>
          <p>
            {items.length === 0
              ? "お気に入りの器や暮らしの道具を登録してみましょう"
              : "検索キーワードや絞り込み条件を変更してみてください"}
          </p>
          <div
            style={{
              display: "flex",
              gap: "12px",
              justifyContent: "center",
              flexWrap: "wrap",
              marginTop: "16px",
            }}
          >
            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={resetFilters}
              >
                絞り込みを解除する
              </button>
            )}
            {items.length === 0 && (
              <>
                <Link href="/items/new" className="btn btn-primary">
                  最初のアイテムを登録
                </Link>
                {!isNotion && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleImportSeed}
                    disabled={importing}
                  >
                    {importing
                      ? "インポート中..."
                      : "初期コレクション（84件）を取り込む"}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      ) : groupBy === "none" ? (
        <div className="items-grid">
          {filteredAndSortedItems.map((item) => renderItemCard(item))}
        </div>
      ) : (
        <>
          {/* Table-of-contents jump bar when grouped */}
          {groups.length > 1 && (
            <div className="group-jump-bar">
              <span className="control-label">
                グループ目次（{groups.length}グループ）:
              </span>
              {groups.map((g) => (
                <a
                  key={g.key}
                  href={`#group-${encodeURIComponent(g.key)}`}
                  className="group-jump-chip"
                >
                  <span>{g.label}</span>
                  <span style={{ color: "var(--text-secondary)" }}>
                    ({g.items.length})
                  </span>
                </a>
              ))}
            </div>
          )}

          {groups.map((group) => {
            const isCollapsed = Boolean(collapsedGroups[group.key]);
            return (
              <section
                key={group.key}
                id={`group-${encodeURIComponent(group.key)}`}
                className="group-section"
              >
                <div className="group-header">
                  <div className="group-title-left">
                    <h2 className="group-title">{group.label}</h2>
                    {group.sublabel && (
                      <span className="group-sublabel">{group.sublabel}</span>
                    )}
                    <span className="group-count-badge">
                      {group.items.length}件
                    </span>
                  </div>
                  <div className="group-header-right">
                    {group.pricedCount > 0 && (
                      <span>
                        計 ¥{group.totalPrice.toLocaleString("ja-JP")}
                      </span>
                    )}
                    <button
                      type="button"
                      className="group-collapse-btn"
                      onClick={() => toggleGroupCollapse(group.key)}
                    >
                      {isCollapsed ? "開く ▼" : "折りたたむ ▲"}
                    </button>
                  </div>
                </div>
                {!isCollapsed && (
                  <div className="items-grid">
                    {group.items.map((item) => renderItemCard(item))}
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}
    </>
  );
}
