import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ItemFormClient } from "@/components/ItemFormClient";
import { requirePageUser } from "@/lib/auth";
import { getAvailableCategories, getUserItemById } from "@/lib/service";
import { getStorageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const parsedId = Number(id);
  if (!Number.isInteger(parsedId) || parsedId <= 0) {
    redirect("/");
  }

  const item = await getUserItemById(user.id, parsedId);
  if (!item) {
    redirect("/");
  }

  const categories = await getAvailableCategories(user.id, item.category);

  return (
    <>
      <AppHeader user={user} storageMode={getStorageMode()} />
      <main className="main-area container">
        <ItemFormClient
          mode="edit"
          categories={categories}
          initialItem={item}
        />
      </main>
      <footer className="site-footer">
        <div className="container">暮らしの棚 © 2026</div>
      </footer>
    </>
  );
}
