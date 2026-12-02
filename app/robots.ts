import type { MetadataRoute } from "next";
import { absoluteUrl } from "./lib/site";

/**
 * /robots.txt: cho phép thu thập website công khai, chặn trang quản trị và
 * API nội bộ (vốn đã yêu cầu đăng nhập; chặn để không phí lượt thu thập).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
