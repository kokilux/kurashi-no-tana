"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { apiHeaders } from "@/lib/client-image";
import type { StorageMode } from "@/lib/storage";
import type { Item, SortOption } from "@/lib/types";

interface ShelfViewProps {
  items: Item[];
  categories: string[];
  selectedCategory: string;
  storageMode?: StorageMode;
}

export function ShelfView({
  items,
  categories,
  selectedCategory,
  storageMode,
}: ShelfViewProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortOption>("newest");
  const [importing, setImporting] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const isNotion = storageMode === "notion";

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter((item) =>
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
            .some((val) => val!.toLowerCase().includes(q))
        )
      : [...items];

    switch (sort) {
      case "oldest":
        return list.sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
      case "usage_desc":
        return list.sort((a, b) => b.usageCount - a.usageCount);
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
  }, [items, query, sort]);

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
            登録アイテム {items.length} 件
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
          {!isNotion && items.length === 0 && selectedCategory === "all" && (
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

      <div className="toolbar-row">
        <input
          type="search"
          className="search-input"
          placeholder="名前・販売地・窯元・プレゼント・メモで検索..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          className="sort-select"
          value={sort}
          onChange={(e) => setSort(e.target.value as SortOption)}
          aria-label="並び替え"
        >
          <option value="newest">新しい順</option>
          <option value="oldest">古い順</option>
          <option value="usage_desc">使用回数が多い順</option>
          <option value="price_desc">値段が高い順</option>
          <option value="price_asc">値段が安い順</option>
        </select>
      </div>

      <div className="category-tabs">
        <Link
          href="/"
          className={`category-tab ${selectedCategory === "all" ? "active" : ""}`}
        >
          すべて
        </Link>
        {categories.map((cat) => (
          <Link
            key={cat}
            href={`/category/${encodeURIComponent(cat)}`}
            className={`category-tab ${selectedCategory === cat ? "active" : ""}`}
          >
            {cat}
          </Link>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <div className="empty-state">
          <h2>該当するアイテムがありません</h2>
          <p>
            {items.length === 0
              ? "お気に入りの器や暮らしの道具を登録してみましょう"
              : "検索キーワードやカテゴリを変更してみてください"}
          </p>
          {items.length === 0 && (
            <div
              style={{
                display: "flex",
                gap: "12px",
                justifyContent: "center",
                flexWrap: "wrap",
              }}
            >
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
            </div>
          )}
        </div>
      ) : (
        <div className="items-grid">
          {filteredItems.map((item) => (
            <div key={item.id} className="item-card">
              <Link href={`/items/${item.id}`}>
                {item.photoUrls.length === 0 ? (
                  <div className="item-image-placeholder">
                    <span>{item.category}</span>
                    <span style={{ fontSize: "11px", opacity: 0.7 }}>
                      No Image
                    </span>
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
                    {[item.salesLocation, item.maker]
                      .filter(Boolean)
                      .join(" / ") || "\u00A0"}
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
          ))}
        </div>
      )}
    </>
  );
}
