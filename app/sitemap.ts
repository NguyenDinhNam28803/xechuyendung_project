import type { MetadataRoute } from "next";
import { getPublicArticles, getPublicVehicles } from "./lib/content";
import { absoluteUrl } from "./lib/site";

/** Trang tĩnh của website công khai (không gồm /admin, /api). */
const staticPages: { path: string; priority: number }[] = [
  { path: "/", priority: 1 },
  { path: "/xe", priority: 0.9 },
  { path: "/tin-tuc", priority: 0.7 },
  { path: "/tu-van-mua-xe", priority: 0.6 },
  { path: "/dich-vu", priority: 0.6 },
  { path: "/lien-he", priority: 0.6 },
  { path: "/phap-ly", priority: 0.4 },
  { path: "/chinh-sach", priority: 0.3 },
  { path: "/gioi-thieu", priority: 0.3 },
];

/**
 * /sitemap.xml: trang tĩnh + mọi xe và bài viết đang công khai, kèm ngày cập
 * nhật thật từ API. Dữ liệu đi qua cùng hàm cache với các trang (tag
 * "vehicles", "articles"), nên tự cập nhật khi quản trị viên sửa nội dung.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [vehicles, articles] = await Promise.all([getPublicVehicles(), getPublicArticles()]);
  return [
    ...staticPages.map((page) => ({ url: absoluteUrl(page.path), priority: page.priority })),
    ...vehicles.map((vehicle) => ({
      url: absoluteUrl(`/xe/${vehicle.slug}`),
      ...(vehicle.updatedAt ? { lastModified: vehicle.updatedAt } : {}),
      priority: 0.8,
    })),
    ...articles.map((article) => ({
      url: absoluteUrl(`/tin-tuc/${article.slug}`),
      ...(article.updatedAt ? { lastModified: article.updatedAt } : {}),
      priority: 0.6,
    })),
  ];
}
