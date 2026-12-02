import { adminFetch } from "./admin-api";

/** Khớp giới hạn của API (`POST /admin/media`) và dưới 4,5 MB của Vercel. */
export const maximumUploadBytes = 4 * 1024 * 1024;
const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];
/** Ảnh lớn hơn được thu nhỏ trên trình duyệt trước khi gửi; server thu tiếp về 2000 px. */
const clientMaxEdge = 2400;

export const acceptedImageTypes = acceptedTypes.join(",");

export type UploadedImage = { id: string; url: string; width: number; height: number };

/**
 * Ảnh chụp điện thoại thường 4–12 MB: thu nhỏ trên trình duyệt (JPEG 90%)
 * để vừa giới hạn tải lên, thay vì bắt người dùng tự nén ảnh. File nhỏ gửi
 * nguyên bản để server tự xử lý với chất lượng tốt nhất.
 */
export async function prepareImage(file: File): Promise<Blob> {
  if (!acceptedTypes.includes(file.type)) {
    throw new Error(`"${file.name}" không phải ảnh JPEG, PNG hoặc WebP.`);
  }
  if (file.size <= maximumUploadBytes) return file;

  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => {
    throw new Error(`Không đọc được ảnh "${file.name}".`);
  });
  const scale = Math.min(1, clientMaxEdge / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob || blob.size > maximumUploadBytes) {
    throw new Error(`Ảnh "${file.name}" quá lớn, kể cả sau khi thu nhỏ.`);
  }
  return blob;
}

export async function uploadImage(file: File): Promise<UploadedImage> {
  const body = new FormData();
  body.append("file", await prepareImage(file), file.name);
  return adminFetch<UploadedImage>("/media", { method: "POST", body });
}
