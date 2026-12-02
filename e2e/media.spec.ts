import { deflateSync } from "node:zlib";
import { expect, test } from "@playwright/test";
import { drawer, runId, toast } from "./helpers";

/** PNG thật (một màu) dựng bằng zlib của Node, không cần file mẫu trong repo. */
function solidPng(width: number, height: number) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (data: Buffer) => {
    let c = 0xffffffff;
    for (const byte of data) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8 bit, RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x55)]);
  const pixels = Buffer.concat(Array.from({ length: height }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

test("tải ảnh xe lên: chặn file giả ảnh, lưu WebP và hiện trên trang công khai", async ({ page }) => {
  const name = `Xe có ảnh E2E ${runId}`;
  const slug = `xe-co-anh-e2e-${runId}`;

  await page.goto("/admin/vehicles");
  await page.getByRole("button", { name: "+ Tạo mới" }).click();
  const panel = drawer(page);
  await panel.getByLabel("Tên xe").fill(name);
  await panel.getByLabel("Hãng xe").fill("Isuzu");
  await panel.getByLabel("Mô tả").fill("Xe dùng để kiểm thử tải ảnh.");
  await panel.getByLabel("Mục đích sử dụng").fill("Kiểm thử");
  await panel.getByLabel("Điểm nổi bật (mỗi dòng một ý)").fill("Có ảnh thật");

  const picker = panel.getByLabel("Chọn ảnh để tải lên");
  // File văn bản đội lốt PNG bị API từ chối sau khi giải mã thử.
  await picker.setInputFiles({ name: "gia.png", mimeType: "image/png", buffer: Buffer.from("not an image") });
  await expect(panel.getByRole("alert")).toContainText("File không phải ảnh hợp lệ.");

  await picker.setInputFiles({ name: "xe-that.png", mimeType: "image/png", buffer: solidPng(320, 200) });
  const preview = panel.getByRole("img", { name: "Ảnh 1" });
  await expect(preview).toHaveAttribute("src", /\/media\/vehicles\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.webp$/);
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(320);
  const imageUrl = await preview.getAttribute("src");
  await expect(panel.getByLabel("URL ảnh 1")).toHaveValue(imageUrl!);

  await panel.getByLabel("Hiển thị công khai").check();
  await panel.getByRole("button", { name: "Lưu xe" }).click();
  await expect(toast(page, "Đã lưu thông tin xe.")).toBeVisible();

  // Trang chi tiết công khai hiển thị đúng ảnh đã tải lên.
  await page.goto(`/xe/${slug}`);
  const published = page.locator(`img[src="${imageUrl}"]`).first();
  await expect(published).toBeVisible();
  await expect.poll(() => published.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  // Dọn dữ liệu.
  const list = await page.request.get(`/api/admin/content/vehicles?q=${runId}`);
  const { items } = (await list.json()) as { items: { id: string; slug: string }[] };
  const vehicle = items.find((item) => item.slug === slug)!;
  expect((await page.request.delete(`/api/admin/content/vehicles/${vehicle.id}`)).ok()).toBeTruthy();
});
