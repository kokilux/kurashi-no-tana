import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { getPopularCategories } from "@/lib/service";

export async function GET(request: Request) {
  try {
    const user = await requireApiUser(request);
    const { searchParams } = new URL(request.url);
    const rawLimit = searchParams.get("limit");
    const limit = rawLimit !== null ? Number(rawLimit) : 10;
    const categories = await getPopularCategories(user.id, limit);
    return NextResponse.json(categories);
  } catch (err) {
    return handleApiError(err);
  }
}
