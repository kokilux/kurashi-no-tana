import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { saveImageFile } from "@/lib/storage";
import { BadRequestError } from "@/lib/types";

export async function POST(request: Request) {
  try {
    await requireApiUser(request);
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new BadRequestError("画像ファイルが選択されていません");
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const photoUrl = await saveImageFile({
      buffer,
      originalFilename: file.name,
      contentType: file.type,
    });

    return NextResponse.json({ url: photoUrl, photoUrl });
  } catch (err) {
    return handleApiError(err);
  }
}
