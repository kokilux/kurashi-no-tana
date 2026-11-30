"use client";

const COMPRESS_THRESHOLD_BYTES = 3 * 1024 * 1024; // 3MB (well below Vercel's 4.5MB serverless request cap)
const MAX_DIMENSION = 2000;

export async function prepareImageForUpload(file: File): Promise<File> {
  if (
    file.size <= COMPRESS_THRESHOLD_BYTES ||
    file.type === "image/gif" ||
    typeof document === "undefined"
  ) {
    return file;
  }

  return new Promise<File>((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
        const scale = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          const base = file.name.replace(/\.[^.]+$/, "");
          resolve(new File([blob], `${base}.jpg`, { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.85
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export function apiHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    "X-Requested-With": "kurashi",
    ...extra,
  };
}
