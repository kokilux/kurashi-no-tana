import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getSessionUser } from "@/lib/auth";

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
  return (
    <LoginForm
      registered={sp.registered === "1" || sp.registered === "true"}
      loggedOut={sp.logout === "1" || sp.logout === ""}
    />
  );
}
