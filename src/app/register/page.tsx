import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/RegisterForm";
import { getSessionUser } from "@/lib/auth";
import { isNotionConfigured } from "@/lib/notion";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/");
  }
  if (isNotionConfigured()) {
    redirect("/login");
  }

  return <RegisterForm />;
}
