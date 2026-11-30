import { AppHeader } from "@/components/AppHeader";
import { ItemFormClient } from "@/components/ItemFormClient";
import { requirePageUser } from "@/lib/auth";
import { getAvailableCategories } from "@/lib/service";
import { getStorageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function NewItemPage() {
  const user = await requirePageUser();
  const categories = await getAvailableCategories(user.id);

  return (
    <>
      <AppHeader user={user} storageMode={getStorageMode()} />
      <main className="main-area container">
        <ItemFormClient mode="create" categories={categories} />
      </main>
      <footer className="site-footer">
        <div className="container">暮らしの棚 © 2026</div>
      </footer>
    </>
  );
}
