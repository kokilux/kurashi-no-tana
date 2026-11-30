import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { createItem, listUserItems } from "@/lib/service";
import type { ItemCreateInput, SortOption } from "@/lib/types";

export async function GET(request: Request) {
  try {
    const user = await requireApiUser(request);
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const query = searchParams.get("q");
    const sort = (searchParams.get("sort") as SortOption | null) ?? "newest";

    const items = await listUserItems(user.id, { category, query, sort });
    return NextResponse.json(items);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser(request);
    const body = (await request.json().catch(() => ({}))) as ItemCreateInput;
    const created = await createItem(user.id, body);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
