import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { jsonLdString, organizationJsonLd, siteName, siteUrl } from "../lib/site";
import "./public.css";

/*
 * Root layout của các trang public (trừ "/" do app/route.ts trả HTML tĩnh).
 * Dùng cùng bộ kit với trang chủ (public/assets/system.css + ui/cards.css, palette stone-blueprint,
 * chữ Archivo có đủ dấu tiếng Việt) để toàn site cùng một giao diện. Không nạp system.js:
 * script đó sửa DOM nên React hydrate sẽ lệch; phần menu điện thoại do SiteHeader (React) đảm nhận.
 * Không nạp globals.css cũ (chỉ còn trang quản trị trong (site) dùng).
 */
export const metadata: Metadata = {
  // Gốc cho URL tuyệt đối (canonical, og:url, og:image) của mọi trang con.
  metadataBase: new URL(siteUrl()),
  title: {
    default: "Xe Chuyên Dụng: xe tải và xe chuyên dụng cho doanh nghiệp",
    template: "%s · Xe Chuyên Dụng",
  },
  description:
    "Xe chữa cháy, xe cứu hộ, xe bồn và xe tải gắn cẩu, tư vấn cấu hình theo công việc và đối chiếu thông số với hồ sơ từng xe.",
  openGraph: { type: "website", locale: "vi_VN", siteName },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#dfdedb",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" data-type="product" data-radius="soft" data-buttons="solid">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font -- cùng nguồn font với trang chủ tĩnh */}
        <link
          href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..600&display=swap"
          rel="stylesheet"
        />
        {/* eslint-disable-next-line @next/next/no-css-tags -- kit CSS tĩnh dùng chung với trang chủ */}
        <link rel="stylesheet" href="/assets/system.css" precedence="kit" />
        {/* eslint-disable-next-line @next/next/no-css-tags -- kit CSS tĩnh dùng chung với trang chủ */}
        <link rel="stylesheet" href="/assets/ui/cards.css" precedence="kit" />
      </head>
      <body>
        <script
          type="application/ld+json"
          // jsonLdString thoát "<" nên nội dung không thể đóng thẻ script.
          dangerouslySetInnerHTML={{ __html: jsonLdString(organizationJsonLd()) }}
        />
        {children}
      </body>
    </html>
  );
}
