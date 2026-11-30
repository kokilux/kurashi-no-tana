import { AppHeader } from "@/components/AppHeader";
import { ShelfView } from "@/components/ShelfView";
import { requirePageUser } from "@/lib/auth";
import type { GroupByOption } from "@/lib/grouping";
import { getUserCategories, listUserItems } from "@/lib/service";
import { getStorageMode } from "@/lib/storage";
import type { SortOption } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_GROUPS = new Set<GroupByOption>([
  "none",
  "category",
  "location",
  "region_area",
  "purchase_month",
  "purchase_year",
  "maker",
]);

const VALID_SORTS = new Set<SortOption>([
  "newest",
  "oldest",
  "purchase_desc",
  "purchase_asc",
  "usage_desc",
  "price_desc",
  "price_asc",
]);

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    category?: string;
    location?: string;
    year?: string;
    group?: string;
    sort?: string;
  }>;
}) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const storageMode = getStorageMode();

  const [items, categories] = await Promise.all([
    listUserItems(user.id),
    getUserCategories(user.id),
  ]);

  const initialGroupBy: GroupByOption =
    sp.group && VALID_GROUPS.has(sp.group as GroupByOption)
      ? (sp.group as GroupByOption)
      : "none";

  const initialSort: SortOption =
    sp.sort && VALID_SORTS.has(sp.sort as SortOption)
      ? (sp.sort as SortOption)
      : "newest";

  return (
    <>
      <AppHeader user={user} storageMode={storageMode} />
      <main className="main-area container">
        <ShelfView
          items={items}
          categories={categories}
          selectedCategory={sp.category || "all"}
          initialLocation={sp.location || "all"}
          initialYear={sp.year || "all"}
          initialGroupBy={initialGroupBy}
          initialSort={initialSort}
          storageMode={storageMode}
        />
      </main>
      <footer className="site-footer">
        <div className="container">暮らしの棚 © 2026</div>
      </footer>
    </>
  );
}
