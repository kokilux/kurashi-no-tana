import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ItemDetailClient } from "@/components/ItemDetailClient";
import { requirePageUser } from "@/lib/auth";
import { getUserItemById, listItemUsageLogs } from "@/lib/service";
import { getStorageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function ItemDetailPage({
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

  const usageLogs = await listItemUsageLogs(user.id, parsedId);

  return (
    <>
      <AppHeader user={user} storageMode={getStorageMode()} />
      <main className="main-area container">
        <ItemDetailClient item={item} usageLogs={usageLogs} />
      </main>
      <footer className="site-footer">
        <div className="container">暮らしの棚 © 2026</div>
      </footer>
    </>
  );
}
