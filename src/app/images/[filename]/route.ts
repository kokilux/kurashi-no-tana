import { NextResponse } from "next/server";
import { handleApiError, requireApiUser } from "@/lib/auth";
import { readImageFile } from "@/lib/storage";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    await requireApiUser(request);
    const { filename } = await params;
    const decodedFilename = decodeURIComponent(filename);

    const image = await readImageFile(decodedFilename);
    if (!image) {
      return new NextResponse(null, { status: 404 });
    }

    return new NextResponse(new Uint8Array(image.buffer), {
      status: 200,
      headers: {
        "Content-Type": image.contentType,
        "Cache-Control": "private, max-age=86400, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
