import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { requirePageUser } from "@/lib/auth";
import {
  compareLocationsGeographically,
  extractPurchaseYear,
} from "@/lib/grouping";
import {
  getLongUnusedItems,
  getPopularCategories,
  getRecentItems,
  listUserItems,
} from "@/lib/service";
import { getStorageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ja-JP", {
    month: "numeric",
    day: "numeric",
    timeZone: "Asia/Tokyo",
  }).format(d);
}

export default async function DiscoveryPage() {
  const user = await requirePageUser();
  const [popularCategories, recentItems, longUnusedItems, allItems] =
    await Promise.all([
      getPopularCategories(user.id, 16),
      getRecentItems(user.id, 12),
      getLongUnusedItems(user.id, 8),
      listUserItems(user.id),
    ]);

  const locationCounts = new Map<string, number>();
  const yearCounts = new Map<string, number>();

  for (const item of allItems) {
    const loc = item.salesLocation?.trim();
    if (loc) {
      locationCounts.set(loc, (locationCounts.get(loc) ?? 0) + 1);
    }
    const y = extractPurchaseYear(item);
    if (y) {
      yearCounts.set(y, (yearCounts.get(y) ?? 0) + 1);
    }
  }

  const locations = Array.from(locationCounts.keys())
    .sort(compareLocationsGeographically)
    .map((loc) => ({ location: loc, count: locationCounts.get(loc) ?? 0 }));

  const years = Array.from(yearCounts.keys())
    .sort((a, b) => b.localeCompare(a))
    .map((year) => ({ year, count: yearCounts.get(year) ?? 0 }));

  return (
    <>
      <AppHeader user={user} storageMode={getStorageMode()} />
      <main className="main-area container">
        <div className="page-header" style={{ marginBottom: "28px" }}>
          <h1 className="page-title">発見</h1>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <Link href="/?group=category" className="btn btn-outline">
              種類ごとで見る
            </Link>
            <Link href="/?group=location" className="btn btn-outline">
              購入地域ごとで見る
            </Link>
            <Link href="/?group=purchase_month" className="btn btn-outline">
              購入年月ごとで見る
            </Link>
          </div>
        </div>

        <section style={{ marginBottom: "40px" }}>
          <h2 style={{ fontSize: "20px", marginBottom: "16px" }}>
            種類別（人気カテゴリ）
          </h2>
          {popularCategories.length === 0 ? (
            <div className="empty-state">まだデータがありません</div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {popularCategories.map((cat) => (
                <Link
                  key={cat.category}
                  href={`/?category=${encodeURIComponent(cat.category)}`}
                  className="discovery-chip"
                >
                  <span>{cat.category}</span>
                  <span className="discovery-chip-count">{cat.count}件</span>
                </Link>
              ))}
            </div>
          )}
        </section>

        {locations.length > 0 && (
          <section style={{ marginBottom: "40px" }}>
            <h2 style={{ fontSize: "20px", marginBottom: "16px" }}>
              購入地域（旅と産地の記録）
            </h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {locations.map((loc) => (
                <Link
                  key={loc.location}
                  href={`/?location=${encodeURIComponent(loc.location)}`}
                  className="discovery-chip"
                >
                  <span>{loc.location}</span>
                  <span className="discovery-chip-count">{loc.count}件</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {years.length > 0 && (
          <section style={{ marginBottom: "40px" }}>
            <h2 style={{ fontSize: "20px", marginBottom: "16px" }}>
              購入年別の記録
            </h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {years.map((y) => (
                <Link
                  key={y.year}
                  href={`/?year=${encodeURIComponent(y.year)}&group=purchase_month`}
                  className="discovery-chip"
                >
                  <span>{y.year}年</span>
                  <span className="discovery-chip-count">{y.count}件</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {longUnusedItems.length > 0 && (
          <section style={{ marginBottom: "44px" }}>
            <h2 style={{ fontSize: "20px", marginBottom: "6px" }}>
              久しぶりに使いませんか？
            </h2>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "14px",
                marginBottom: "18px",
              }}
            >
              まだ使っていない、またはしばらく出番のないアイテムたち
            </p>
            <div className="items-grid">
              {longUnusedItems.map((item) => (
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
                      <div className="item-meta">
                        <span className="item-category">{item.category}</span>
                        <span className="usage-count">
                          {item.usageCount}回使用
                        </span>
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 style={{ fontSize: "20px", marginBottom: "18px" }}>
            最近登録されたアイテム
          </h2>
          {recentItems.length === 0 ? (
            <div className="empty-state">まだアイテムがありません</div>
          ) : (
            <div className="items-grid">
              {recentItems.map((item) => (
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
                      <div className="item-meta">
                        <span className="item-category">{item.category}</span>
                        <span>{formatShortDate(item.createdAt)}</span>
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
      <footer className="site-footer">
        <div className="container">暮らしの棚 © 2026</div>
      </footer>
    </>
  );
}
