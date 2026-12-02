/** Hàm thuần của SEO và cache: URL tuyệt đối, mô tả meta, JSON-LD an toàn, tag cache. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { tagsForAdminWrite } from "../app/lib/content-tags.ts";
import { absoluteUrl, breadcrumbJsonLd, jsonLdString, metaDescription, siteUrl } from "../app/lib/site.ts";

describe("siteUrl / absoluteUrl", () => {
  it("ưu tiên SITE_URL, bỏ dấu / cuối, rồi tới tên miền production của Vercel", () => {
    const saved = { site: process.env.SITE_URL, vercel: process.env.VERCEL_PROJECT_PRODUCTION_URL };
    try {
      process.env.SITE_URL = "https://xechuyendung.vn/";
      assert.equal(siteUrl(), "https://xechuyendung.vn");
      assert.equal(absoluteUrl("/xe/a"), "https://xechuyendung.vn/xe/a");
      assert.equal(absoluteUrl("https://cdn.example/a.webp"), "https://cdn.example/a.webp");
      delete process.env.SITE_URL;
      process.env.VERCEL_PROJECT_PRODUCTION_URL = "xe.vercel.app";
      assert.equal(siteUrl(), "https://xe.vercel.app");
    } finally {
      if (saved.site === undefined) delete process.env.SITE_URL;
      else process.env.SITE_URL = saved.site;
      if (saved.vercel === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
      else process.env.VERCEL_PROJECT_PRODUCTION_URL = saved.vercel;
    }
  });
});

describe("metaDescription", () => {
  it("gộp khoảng trắng và cắt ở ranh giới từ trong 160 ký tự", () => {
    assert.equal(metaDescription("Xe  tải\n5 tấn"), "Xe tải 5 tấn");
    const long = metaDescription("xe ".repeat(100));
    assert.ok(long.length <= 160);
    assert.ok(long.endsWith("…"));
  });
});

describe("jsonLdString", () => {
  it("không để nội dung đóng thẻ <script> (chống chèn mã qua tên xe)", () => {
    const text = jsonLdString({ name: "</script><script>alert(1)</script>" });
    assert.ok(!text.includes("</script>"));
    assert.deepEqual(JSON.parse(text), { name: "</script><script>alert(1)</script>" });
  });

  it("đánh số breadcrumb từ 1 với URL tuyệt đối", () => {
    const data = breadcrumbJsonLd([{ name: "Trang chủ", path: "/" }, { name: "Xe", path: "/xe" }]);
    assert.equal(data.itemListElement[1].position, 2);
    assert.match(data.itemListElement[1].item, /^https?:\/\/.+\/xe$/);
  });
});

describe("tagsForAdminWrite", () => {
  it("xóa đúng cache trang công khai theo phân hệ quản trị", () => {
    assert.deepEqual(tagsForAdminWrite(["vehicles", "x"]), ["vehicles"]);
    // Đổi tên danh mục đổi luôn tên trên xe.
    assert.deepEqual(tagsForAdminWrite(["vehicle-categories"]), ["vehicle-categories", "vehicles"]);
    assert.deepEqual(tagsForAdminWrite(["import-defaults"]), ["vehicles", "vehicle-categories", "articles"]);
    assert.deepEqual(tagsForAdminWrite(["contact-submissions", "x", "status"]), []);
    assert.deepEqual(tagsForAdminWrite(["media"]), []);
  });
});
