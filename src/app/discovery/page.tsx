import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { requirePageUser } from "@/lib/auth";
import {
  getLongUnusedItems,
  getPopularCategories,
  getRecentItems,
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
  const [popularCategories, recentItems, longUnusedItems] = await Promise.all([
    getPopularCategories(user.id, 12),
    getRecentItems(user.id, 12),
    getLongUnusedItems(user.id, 8),
  ]);

  return (
    <>
      <AppHeader user={user} storageMode={getStorageMode()} />
      <main className="main-area container">
        <h1 className="page-title" style={{ marginBottom: "32px" }}>
          発見
        </h1>

        <section style={{ marginBottom: "44px" }}>
          <h2 style={{ fontSize: "20px", marginBottom: "18px" }}>
            人気カテゴリ
          </h2>
          {popularCategories.length === 0 ? (
            <div className="empty-state">まだデータがありません</div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
              {popularCategories.map((cat) => (
                <Link
                  key={cat.category}
                  href={`/category/${encodeURIComponent(cat.category)}`}
                  className="discovery-chip"
                >
                  <span>{cat.category}</span>
                  <span className="discovery-chip-count">{cat.count}件</span>
                </Link>
              ))}
            </div>
          )}
        </section>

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
