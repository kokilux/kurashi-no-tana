import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { getUserCategories } from "@/lib/service";

export async function GET(request: Request) {
  try {
    const user = await requireApiUser(request);
    const categories = await getUserCategories(user.id);
    return NextResponse.json(categories);
  } catch (err) {
    return handleApiError(err);
  }
}
