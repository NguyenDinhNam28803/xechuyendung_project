import { articles as staticArticles, type Article } from "../data/articles";
import {
  getVehicleBySlug as getStaticVehicleBySlug,
  sampleVehicleCategories,
  vehicles as staticVehicles,
  type Vehicle,
} from "../data/vehicles";
import type { paths } from "./generated/api-schema";

/** Danh mục xe công khai: tên, slug dùng trong `/xe?loai=`, mô tả. */
export type PublicVehicleCategory =
  paths["/api/v1/vehicle-categories"]["get"]["responses"][200]["content"]["application/json"][number];
import { cacheLife, cacheTag } from "next/cache";
import { contentTags as contentTagValues } from "./content-tags";
import {
  pendingPolicies,
  type LegalResource,
  type LegalResourceType,
} from "../data/legal-resources";

const apiBaseUrl =
  process.env.CONTENT_API_URL ?? "http://localhost:4000/api/v1";

/**
 * Tag cache của nội dung công khai. BFF quản trị gọi `revalidateTag` với các
 * tag này sau mỗi thao tác ghi thành công (app/lib/content-tags.ts).
 */
export { contentTags } from "./content-tags";

/** Nội dung công khai từ API kèm ngày cập nhật (sitemap) và trường SEO. */
export type PublicVehicle = Vehicle & {
  seoTitle?: string | null;
  seoDescription?: string | null;
  updatedAt?: string;
};
export type PublicArticle = Article & {
  seoTitle?: string | null;
  seoDescription?: string | null;
  updatedAt?: string;
};

/*
 * Cache (Next.js 16, "use cache"):
 *  - Dữ liệu từ API: cacheLife("hours") + cacheTag → trang dựng sẵn, không gọi
 *    API mỗi lượt xem; quản trị viên sửa thì tag bị xóa ngay (BFF), nội dung
 *    đổi theo ở lượt xem kế tiếp. "hours" giới hạn độ cũ khi dữ liệu bị sửa
 *    ngoài trang quản trị (SQL tay, script).
 *  - API không phản hồi: dùng dữ liệu mẫu nhưng cacheLife("seconds"). Thời hạn
 *    ngắn khiến Next không đưa kết quả vào trang dựng sẵn lúc build (dynamic
 *    hole), nên dữ liệu mẫu không bị "đóng băng" khi build lúc API đang lỗi.
 */

export async function getPublicVehicles(): Promise<PublicVehicle[]> {
  "use cache";
  cacheTag(contentTagValues.vehicles);
  const result = await loadJson<PublicVehicle[]>("/vehicles");
  if (result.kind === "ok") {
    cacheLife("hours");
    return result.data;
  }
  cacheLife("seconds");
  return staticVehicles;
}

export async function getPublicVehicle(slug: string): Promise<PublicVehicle | undefined> {
  "use cache";
  cacheTag(contentTagValues.vehicles);
  const result = await loadJson<PublicVehicle>(`/vehicles/${encodeURIComponent(slug)}`);
  if (result.kind === "ok" || result.kind === "not-found") {
    cacheLife("hours");
    return result.kind === "ok" ? result.data : undefined;
  }
  cacheLife("seconds");
  return getStaticVehicleBySlug(slug);
}

export async function getPublicVehicleCategories(): Promise<PublicVehicleCategory[]> {
  "use cache";
  cacheTag(contentTagValues.vehicleCategories);
  const result = await loadJson<PublicVehicleCategory[]>("/vehicle-categories");
  if (result.kind === "ok") {
    cacheLife("hours");
    return result.data;
  }
  cacheLife("seconds");
  return sampleVehicleCategories;
}

export async function getPublicArticles(): Promise<PublicArticle[]> {
  "use cache";
  cacheTag(contentTagValues.articles);
  const result = await loadJson<PublicArticle[]>("/articles");
  if (result.kind === "ok") {
    cacheLife("hours");
    return result.data;
  }
  cacheLife("seconds");
  return staticArticles;
}

export async function getPublicArticle(slug: string): Promise<PublicArticle | undefined> {
  "use cache";
  cacheTag(contentTagValues.articles);
  const result = await loadJson<PublicArticle>(`/articles/${encodeURIComponent(slug)}`);
  if (result.kind === "ok" || result.kind === "not-found") {
    cacheLife("hours");
    return result.kind === "ok" ? result.data : undefined;
  }
  cacheLife("seconds");
  return staticArticles.find((article) => article.slug === slug);
}

export async function getPublicLegalResources(
  resourceType: LegalResourceType,
): Promise<LegalResource[]> {
  "use cache";
  cacheTag(contentTagValues.legalResources);
  const result = await loadJson<LegalResource[]>(
    `/legal-resources?type=${encodeURIComponent(resourceType)}`,
  );
  if (result.kind === "ok") {
    cacheLife("hours");
    return result.data;
  }
  cacheLife("seconds");
  return resourceType === "policy" ? pendingPolicies : [];
}

/**
 * Slug hiện tại của một xe/bài viết đã đổi slug (để trả 301 từ link cũ);
 * undefined nếu không có chuyển hướng hoặc API không phản hồi.
 */
export async function getSlugRedirect(
  type: "vehicle" | "article",
  slug: string,
): Promise<string | undefined> {
  "use cache";
  cacheTag(type === "vehicle" ? contentTagValues.vehicles : contentTagValues.articles);
  const result = await loadJson<{ slug: string }>(
    `/redirects/${type}/${encodeURIComponent(slug)}`,
  );
  if (result.kind === "unavailable") {
    cacheLife("seconds");
    return undefined;
  }
  cacheLife("hours");
  return result.kind === "ok" ? result.data.slug : undefined;
}

type LoadResult<T> =
  | { kind: "ok"; data: T }
  | { kind: "not-found" }
  | { kind: "unavailable" };

/**
 * Gọi API nội dung. Lỗi mạng, hết thời gian chờ hoặc lỗi 5xx đều coi là "API
 * không phản hồi" để trang dùng dữ liệu mẫu thay vì lỗi (kể cả lúc build).
 */
async function loadJson<T>(path: string): Promise<LoadResult<T>> {
  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (response.status === 404) return { kind: "not-found" };
    if (!response.ok) {
      console.error(`Content API returned ${response.status} for ${path}; using sample content.`);
      return { kind: "unavailable" };
    }
    return { kind: "ok", data: (await response.json()) as T };
  } catch (error) {
    console.error("Content API is unavailable; using the bundled sample content.", error);
    return { kind: "unavailable" };
  }
}
