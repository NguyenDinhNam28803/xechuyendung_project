// Đuôi .ts: để test node:test (type stripping) nạp được module này.
import { CONTACT_NAME, EMAIL, PHONE } from "../components/site-constants.ts";

/**
 * Địa chỉ gốc của website cho URL tuyệt đối (canonical, sitemap, Open Graph,
 * JSON-LD). Thứ tự: SITE_URL (đặt khi có tên miền chính thức) → tên miền
 * production của Vercel → localhost khi phát triển.
 */
export function siteUrl(): string {
  const configured = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  if (configured) return configured;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3002";
}

export const siteName = "Xe Chuyên Dụng";

/** URL tuyệt đối từ đường dẫn nội bộ; URL tuyệt đối giữ nguyên. */
export function absoluteUrl(path: string) {
  return /^https?:\/\//.test(path) ? path : `${siteUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

/** Cắt mô tả cho thẻ meta (Google hiển thị khoảng 155–160 ký tự). */
export function metaDescription(text: string, maximum = 160) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maximum) return clean;
  const cut = clean.slice(0, maximum - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), maximum - 20))}…`;
}

/** JSON-LD Organization: tên, điện thoại, email liên hệ (đặt ở layout công khai và trang chủ). */
export function organizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteName,
    url: siteUrl(),
    email: EMAIL,
    telephone: PHONE,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: PHONE,
      contactType: "sales",
      name: CONTACT_NAME,
      areaServed: "VN",
      availableLanguage: "vi",
    },
  };
}

/** JSON-LD BreadcrumbList từ danh sách { tên, đường dẫn }. */
export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/**
 * Chuỗi JSON an toàn để đặt trong <script type="application/ld+json">: thoát
 * "<" để nội dung do quản trị viên nhập (tên xe có "</script>") không thể đóng
 * thẻ script và chèn mã.
 */
export function jsonLdString(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
