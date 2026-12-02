import { revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { articles } from "../../../../data/articles";
import { vehicles } from "../../../../data/vehicles";
import {
  apiBaseUrl,
  sessionCookie,
  sessionCookieOptions,
  unavailable,
} from "../../../../lib/admin-backend";
import { forwardedQueryKeys, isAllowedPath } from "../../../../lib/admin-paths";
import { tagsForAdminWrite } from "../../../../lib/content-tags";

type RouteContext = { params: Promise<{ path: string[] }> };

/** 4 MB ảnh + phần đầu multipart; khớp giới hạn của API và dưới 4,5 MB của Vercel. */
const maximumUploadRequestBytes = 4 * 1024 * 1024 + 64 * 1024;

export async function GET(request: Request, context: RouteContext) {
  return proxy(request, context);
}

export async function POST(request: Request, context: RouteContext) {
  return proxy(request, context);
}

export async function PATCH(request: Request, context: RouteContext) {
  return proxy(request, context);
}

export async function DELETE(request: Request, context: RouteContext) {
  return proxy(request, context);
}

async function proxy(request: Request, context: RouteContext) {
  const { path } = await context.params;
  if (!isAllowedPath(path)) {
    return Response.json({ message: "Đường dẫn không hợp lệ." }, { status: 404 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookie)?.value;
  if (!token) {
    return Response.json(
      { message: "Vui lòng đăng nhập quản trị." },
      { status: 401 },
    );
  }

  const requestUrl = new URL(request.url);
  const query = new URLSearchParams();
  if (request.method === "GET") {
    for (const key of forwardedQueryKeys) {
      const value = requestUrl.searchParams.get(key);
      if (value !== null) query.set(key, value);
    }
  }
  const queryString = query.size > 0 ? `?${query.toString()}` : "";
  const url = `${apiBaseUrl}/admin/${path.map(encodeURIComponent).join("/")}${queryString}`;
  const headers = new Headers({ Authorization: `Bearer ${token}` });
  let body: string | undefined;

  const isUpload = path.length === 1 && path[0] === "media";
  if (isUpload) {
    // Tải ảnh: chuyển nguyên multipart (nhị phân) cho API, giữ boundary trong
    // Content-Type. Chặn sớm body quá lớn; API tự kiểm tra lại (≤ 4 MB/ảnh).
    const contentType = request.headers.get("content-type") ?? "";
    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (request.method !== "POST" || !contentType.startsWith("multipart/form-data")) {
      return Response.json({ message: "Yêu cầu tải ảnh không hợp lệ." }, { status: 400 });
    }
    if (declaredLength > maximumUploadRequestBytes) {
      return Response.json({ message: "Ảnh vượt quá 4 MB." }, { status: 413 });
    }
    headers.set("Content-Type", contentType);
  }
  if (!isUpload && (request.method === "POST" || request.method === "PATCH")) {
    headers.set("Content-Type", "application/json");
    // Nội dung mẫu lấy từ dữ liệu tĩnh của website; server luôn lưu ở trạng
    // thái nháp để người quản trị duyệt trước khi công khai.
    body =
      path.length === 1 && path[0] === "import-defaults"
        ? JSON.stringify({
            vehicles: vehicles.map(withDraftFlag),
            articles: articles.map(withDraftFlag),
          })
        : await request.text();
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: request.method,
      headers,
      body: isUpload ? await request.arrayBuffer() : body,
      cache: "no-store",
      signal: AbortSignal.timeout(isUpload ? 30_000 : 10_000),
    });
  } catch (error) {
    return unavailable("an admin request", error);
  }

  if (response.status === 401) {
    cookieStore.set(sessionCookie, "", sessionCookieOptions(0));
  }
  // Ghi thành công nội dung công khai → xóa cache trang công khai liên quan.
  // { expire: 0 }: lượt xem kế tiếp lấy dữ liệu mới ngay (không trả bản cũ),
  // để biên tập viên thấy thay đổi khi mở trang ngay sau khi lưu.
  if (response.ok && request.method !== "GET") {
    for (const tag of tagsForAdminWrite(path)) revalidateTag(tag, { expire: 0 });
  }
  return new Response(await response.text(), {
    status: response.status,
    headers: {
      "Content-Type": response.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function withDraftFlag<T extends object>(item: T) {
  return { ...item, isPublished: false };
}
