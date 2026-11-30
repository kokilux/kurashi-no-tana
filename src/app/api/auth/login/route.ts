import { NextResponse } from "next/server";
import {
  attachSessionCookie,
  handleApiError,
  verifyMutationCsrf,
} from "@/lib/auth";
import { authenticateUser } from "@/lib/service";

export async function POST(request: Request) {
  try {
    verifyMutationCsrf(request);
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      password?: string;
    };

    const user = await authenticateUser(body.email ?? "", body.password ?? "");
    if (!user) {
      return NextResponse.json(
        { error: "メールアドレスまたはパスワードが正しくありません。" },
        { status: 401 }
      );
    }

    const res = NextResponse.json({ user });
    return attachSessionCookie(res, user, request);
  } catch (err) {
    return handleApiError(err);
  }
}
