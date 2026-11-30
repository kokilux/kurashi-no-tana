import { NextResponse } from "next/server";
import { getSessionUser, handleApiError } from "@/lib/auth";
import { isNotionConfigured, readNotionPageImage } from "@/lib/notion";
import { NotFoundError, UnauthorizedError } from "@/lib/types";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ pageId: string; index: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      throw new UnauthorizedError("画像の閲覧にはログインが必要です");
    }
    if (!isNotionConfigured()) {
      throw new NotFoundError("Notion連携が有効ではありません");
    }

    const { pageId, index } = await params;
    const image = await readNotionPageImage(pageId, index);
    if (!image) {
      throw new NotFoundError("画像が見つかりません");
    }

    return new NextResponse(new Uint8Array(image.buffer), {
      status: 200,
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "private, max-age=3000",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
