import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { listItemUsageLogs } from "@/lib/service";
import { BadRequestError } from "@/lib/types";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ itemId: string }> }
) {
  try {
    const user = await requireApiUser(request);
    const { itemId } = await params;
    const parsedId = Number(itemId);
    if (!Number.isInteger(parsedId) || parsedId <= 0) {
      throw new BadRequestError("不正なアイテムIDです");
    }
    const logs = await listItemUsageLogs(user.id, parsedId);
    return NextResponse.json(logs);
  } catch (err) {
    return handleApiError(err);
  }
}
