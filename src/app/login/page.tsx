import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getSessionUser } from "@/lib/auth";
import { getStorageMode } from "@/lib/storage";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; logout?: string }>;
}) {
  const user = await getSessionUser();
  if (user) {
    redirect("/");
  }

  const sp = await searchParams;
  const isCustomOwnerPasswordSet = Boolean(
    process.env.APP_LOGIN_PASSWORD?.trim()
  );

  return (
    <LoginForm
      registered={sp.registered === "1" || sp.registered === "true"}
      loggedOut={sp.logout === "1" || sp.logout === ""}
      storageMode={getStorageMode()}
      showDemoShortcut={!isCustomOwnerPasswordSet}
    />
  );
}
