import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  handleApiError,
  verifyMutationCsrf,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    verifyMutationCsrf(request);
    const res = NextResponse.json({ ok: true });
    return clearSessionCookie(res, request);
  } catch (err) {
    return handleApiError(err);
  }
}
