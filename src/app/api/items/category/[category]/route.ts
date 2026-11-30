import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { listUserItems } from "@/lib/service";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ category: string }> }
) {
  try {
    const user = await requireApiUser(request);
    const { category } = await params;
    const decodedCategory = decodeURIComponent(category);
    const items = await listUserItems(user.id, { category: decodedCategory });
    return NextResponse.json(items);
  } catch (err) {
    return handleApiError(err);
  }
}
