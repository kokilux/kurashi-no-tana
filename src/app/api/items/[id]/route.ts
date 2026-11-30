import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { deleteItem, getUserItemById, updateItem } from "@/lib/service";
import { BadRequestError, type ItemUpdateInput, NotFoundError } from "@/lib/types";

function parseId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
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
    const item = await getUserItemById(user.id, parseId(id));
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
    const updated = await updateItem(user.id, parseId(id), body);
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
    await deleteItem(user.id, parseId(id));
    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
