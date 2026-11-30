import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { invalidateNotionCache, isNotionConfigured } from "@/lib/notion";

export async function POST(request: Request) {
  try {
    await requireApiUser(request);
    if (isNotionConfigured()) {
      invalidateNotionCache();
    }
    return NextResponse.json({ synced: true });
  } catch (err) {
    return handleApiError(err);
  }
}
