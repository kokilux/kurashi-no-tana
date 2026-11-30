import { NextResponse } from "next/server";
import { handleApiError, verifyMutationCsrf } from "@/lib/auth";
import { registerUser } from "@/lib/service";

export async function POST(request: Request) {
  try {
    verifyMutationCsrf(request);
    const body = (await request.json().catch(() => ({}))) as {
      name?: string;
      email?: string;
      password?: string;
    };

    const user = await registerUser({
      name: body.name ?? "",
      email: body.email ?? "",
      password: body.password ?? "",
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
