import { AppHeader } from "@/components/AppHeader";
import { ShelfView } from "@/components/ShelfView";
import { requirePageUser } from "@/lib/auth";
import { getUserCategories, listUserItems } from "@/lib/service";
import { getStorageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const user = await requirePageUser();
  const storageMode = getStorageMode();
  const { category } = await params;
  const decodedCategory = decodeURIComponent(category);

  const [items, categories] = await Promise.all([
    listUserItems(user.id, { category: decodedCategory }),
    getUserCategories(user.id),
  ]);

  return (
    <>
      <AppHeader user={user} storageMode={storageMode} />
      <main className="main-area container">
        <ShelfView
          items={items}
          categories={categories}
          selectedCategory={decodedCategory}
          storageMode={storageMode}
        />
      </main>
      <footer className="site-footer">
        <div className="container">暮らしの棚 © 2026</div>
      </footer>
    </>
  );
}
