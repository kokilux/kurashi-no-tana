import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { createUsageLog } from "@/lib/service";
import type { UsageLogCreateInput } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const user = await requireApiUser(request);
    const body = (await request.json().catch(() => ({}))) as UsageLogCreateInput;
    const created = await createUsageLog(user.id, body);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
