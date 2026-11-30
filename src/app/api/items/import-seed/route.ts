import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { importSeedItemsForUser } from "@/lib/service";

export async function POST(request: Request) {
  try {
    const user = await requireApiUser(request);
    const importedCount = await importSeedItemsForUser(user.id);
    return NextResponse.json({ importedCount }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
