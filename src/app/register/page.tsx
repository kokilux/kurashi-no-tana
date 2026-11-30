import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/RegisterForm";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) {
    redirect("/");
  }

  return <RegisterForm />;
}
