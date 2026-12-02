import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    agentUpgrade: "security",
    // Hai root layout ((home) và (site)) nên không còn layout chung để dựng trang 404:
    // app/global-not-found.tsx thay thế.
    globalNotFound: true,
  },
  cacheComponents: true,
  /*
   * Bot nhận metadata "chặn" (không stream): Next chờ generateMetadata rồi mới
   * gửi trang. Nhờ vậy redirect trong generateMetadata (slug cũ → slug mới)
   * trả 308 thật, và thẻ meta nằm trong <head>. Danh sách = mặc định của Next
   * 16 (next/dist/shared/lib/router/utils/html-bots.js) + Googlebot (mặc định
   * Next stream metadata cho Googlebot nên link cũ chỉ được chuyển hướng phía
   * trình duyệt) + Zalo (xem trước link khi chia sẻ). Đánh đổi: bot chờ lâu hơn
   * một chút trước khi nhận byte đầu tiên.
   */
  htmlLimitedBots:
    /Googlebot|Zalo|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
