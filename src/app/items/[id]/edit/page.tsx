import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ItemFormClient } from "@/components/ItemFormClient";
import { requirePageUser } from "@/lib/auth";
import { getAvailableCategories, getUserItemById } from "@/lib/service";
import { getStorageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export default async function EditItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePageUser();
  const { id } = await params;
  const trimmedId = (id ?? "").trim();
  if (!SAFE_ID_REGEX.test(trimmedId)) {
    redirect("/");
  }

  const item = await getUserItemById(user.id, trimmedId);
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
