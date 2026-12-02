import { expect, test } from "@playwright/test";
import { drawer, runId } from "./helpers";

/**
 * SEO và cache của trang công khai: robots/sitemap, thẻ meta từ trường SEO,
 * JSON-LD, trang cập nhật ngay khi quản trị viên sửa (xóa cache theo tag) và
 * link slug cũ chuyển hướng vĩnh viễn sang slug mới.
 */
test("SEO: robots, sitemap, thẻ meta, JSON-LD, cache theo tag và chuyển hướng slug cũ", async ({ page }) => {
  const slug = `xe-seo-e2e-${runId}`;
  const seoTitle = `Xe cứu hộ sàn trượt giá tốt ${runId}`;
  const seoDescription = "Tư vấn xe cứu hộ sàn trượt theo công việc, đối chiếu thông số với hồ sơ xe.";

  const robots = await page.request.get("/robots.txt");
  expect(await robots.text()).toMatch(/Disallow: \/admin[\s\S]*Sitemap: .*\/sitemap\.xml/);

  // Xe công khai có trường SEO riêng (qua BFF như trang quản trị).
  const created = await page.request.post("/api/admin/content/vehicles", {
    data: {
      slug,
      name: `Xe cứu hộ E2E ${runId}`,
      make: "Hino",
      category: "Xe cứu hộ",
      description: "Mô tả mặc định của xe dùng cho kiểm thử SEO.",
      artwork: "rescue",
      images: [],
      badge: "Kiểm thử",
      useCase: "Cứu hộ",
      highlights: ["Sàn trượt"],
      knownDetails: [],
      isPublished: true,
      seoTitle,
      seoDescription,
    },
  });
  expect(created.status()).toBe(201);
  const { id } = (await created.json()) as { id: string };

  const sitemap = await (await page.request.get("/sitemap.xml")).text();
  expect(sitemap).toContain(`/xe/${slug}</loc>`);

  // Thẻ meta lấy từ trường SEO; canonical và JSON-LD breadcrumb có mặt.
  await page.goto(`/xe/${slug}`);
  await expect(page).toHaveTitle(seoTitle);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", seoDescription);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`/xe/${slug}$`));
  const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(jsonLd.some((text) => text.includes('"BreadcrumbList"') && text.includes(slug))).toBe(true);
  expect(jsonLd.some((text) => text.includes('"Organization"'))).toBe(true);

  // Sửa qua BFF → cache của trang bị xóa, lượt xem kế tiếp thấy ngay tên mới.
  const renamed = `Xe cứu hộ đổi tên E2E ${runId}`;
  expect((await page.request.patch(`/api/admin/content/vehicles/${id}`, { data: { name: renamed } })).ok()).toBeTruthy();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: renamed })).toBeVisible();

  // Đổi slug → link cũ trả 308 về slug mới cho bot (Googlebot nhận metadata
  // chặn, xem htmlLimitedBots trong next.config.ts); trình duyệt được chuyển
  // hướng phía client và vẫn tới đúng trang mới.
  const newSlug = `${slug}-moi`;
  expect((await page.request.patch(`/api/admin/content/vehicles/${id}`, { data: { slug: newSlug } })).ok()).toBeTruthy();
  const old = await page.request.get(`/xe/${slug}`, {
    maxRedirects: 0,
    headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" },
  });
  expect(old.status()).toBe(308);
  expect(old.headers().location).toMatch(new RegExp(`/xe/${newSlug}$`));
  await page.goto(`/xe/${slug}`);
  await expect(page).toHaveURL(new RegExp(`/xe/${newSlug}$`));

  // Form quản trị hiển thị trường SEO và bản xem trước trên Google.
  await page.goto("/admin/vehicles");
  await page.getByLabel("Tìm trong xe").fill(runId);
  await page.getByRole("row", { name: new RegExp(renamed) }).getByRole("button", { name: "Sửa" }).click();
  const panel = drawer(page);
  await expect(panel.getByLabel(/Tiêu đề trên Google/)).toHaveValue(seoTitle);
  await expect(panel.getByRole("group", { name: "Xem trước kết quả tìm kiếm" })).toContainText(seoTitle);
  await panel.getByRole("button", { name: "Hủy" }).click();

  expect((await page.request.delete(`/api/admin/content/vehicles/${id}`)).ok()).toBeTruthy();
});
