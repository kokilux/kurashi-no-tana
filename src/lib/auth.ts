import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { createSessionToken, verifySessionToken } from "./crypto";
import { getUserById } from "./service";
import {
  AppError,
  ForbiddenError,
  type SessionUser,
  UnauthorizedError,
} from "./types";

export const SESSION_COOKIE_NAME = "kurashi_session";
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const decoded = verifySessionToken(token);
  if (!decoded) return null;

  // Confirm user still exists in store
  const existing = await getUserById(decoded.id);
  return existing;
}

export async function requirePageUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireApiUser(request: Request): Promise<SessionUser> {
  const method = request.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    verifyMutationCsrf(request);
  }

  const user = await getSessionUser();
  if (!user) {
    throw new UnauthorizedError("ログインが必要です");
  }
  return user;
}

export function verifyMutationCsrf(request: Request): void {
  const origin = request.headers.get("origin");
  const rawHost =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  const host = rawHost?.split(",")[0]?.trim();

  if (origin && host) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new ForbiddenError("不正なオリジンからのリクエストです");
    }
    if (originHost === host) {
      return;
    }
    throw new ForbiddenError("不正なオリジンからのリクエストです");
  }

  const customHeader = request.headers.get("x-requested-with");
  if (customHeader === "kurashi") {
    return;
  }

  throw new ForbiddenError(
    "CSRF保護ヘッダー（X-Requested-With: kurashi）または同一オリジン検証が必要です"
  );
}

function getCookieSecurityOptions(request?: Request): {
  sameSite: "lax" | "none";
  secure: boolean;
} {
  const rawHost =
    request?.headers.get("x-forwarded-host") || request?.headers.get("host");
  const host = rawHost?.split(",")[0]?.trim() ?? "";
  if (host.endsWith(".e2b.app")) {
    return { sameSite: "none", secure: true };
  }

  const forwardedProto = request?.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim();
  const isHttps = request
    ? forwardedProto === "https" || request.url.startsWith("https://")
    : process.env.NODE_ENV === "production";

  return {
    sameSite: "lax",
    secure: isHttps,
  };
}

export function attachSessionCookie(
  response: NextResponse,
  user: SessionUser,
  request?: Request
): NextResponse {
  const token = createSessionToken(user);
  const { sameSite, secure } = getCookieSecurityOptions(request);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite,
    secure,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

export function clearSessionCookie(
  response: NextResponse,
  request?: Request
): NextResponse {
  const { sameSite, secure } = getCookieSecurityOptions(request);
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite,
    secure,
    path: "/",
    maxAge: 0,
  });
  return response;
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AppError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  console.error("Unhandled API error:", err);
  return NextResponse.json(
    { error: "サーバー内部でエラーが発生しました" },
    { status: 500 }
  );
}
