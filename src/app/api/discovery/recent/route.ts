import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { getRecentItems } from "@/lib/service";

export async function GET(request: Request) {
  try {
    const user = await requireApiUser(request);
    const { searchParams } = new URL(request.url);
    const rawLimit = searchParams.get("limit");
    const limit = rawLimit !== null ? Number(rawLimit) : 20;
    const items = await getRecentItems(user.id, limit);
    return NextResponse.json(items);
  } catch (err) {
    return handleApiError(err);
  }
}
