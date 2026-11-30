import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { deleteItem, getUserItemById, updateItem } from "@/lib/service";
import { BadRequestError, type ItemUpdateInput, NotFoundError } from "@/lib/types";

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

function parseItemId(raw: string): string {
  const id = (raw ?? "").trim();
  if (!SAFE_ID_REGEX.test(id)) {
    throw new BadRequestError("不正なアイテムIDです");
  }
  return id;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser(request);
    const { id } = await params;
    const item = await getUserItemById(user.id, parseItemId(id));
    if (!item) {
      throw new NotFoundError("アイテムが見つかりません");
    }
    return NextResponse.json(item);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser(request);
    const { id } = await params;
    const body = (await request.json().catch(() => ({}))) as ItemUpdateInput;
    const updated = await updateItem(user.id, parseItemId(id), body);
    return NextResponse.json(updated);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireApiUser(request);
    const { id } = await params;
    await deleteItem(user.id, parseItemId(id));
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
