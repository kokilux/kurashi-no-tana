import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { listItemUsageLogs } from "@/lib/service";
import { BadRequestError } from "@/lib/types";

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ itemId: string }> }
) {
  try {
    const user = await requireApiUser(request);
    const { itemId } = await params;
    const trimmed = (itemId ?? "").trim();
    if (!SAFE_ID_REGEX.test(trimmed)) {
      throw new BadRequestError("不正なアイテムIDです");
    }
    const logs = await listItemUsageLogs(user.id, trimmed);
    return NextResponse.json(logs);
  } catch (err) {
    return handleApiError(err);
  }
}
