import { expect, test } from "@playwright/test";
import { confirmDialog, drawer, runId, toast } from "./helpers";

/**
 * Dữ liệu tạo trong quản trị phải đi tới website công khai: danh mục mới hiện
 * thành nhóm lọc ở /xe (theo slug), form liên hệ nhận đúng xe và danh mục,
 * và yêu cầu gửi lên hiện lại trong quản trị.
 */
test("danh mục và xe tạo trong quản trị hiện ở trang /xe và form liên hệ", async ({ page }) => {
  const categoryName = `Xe nâng E2E ${runId}`;
  const categorySlug = `xe-nang-e2e-${runId}`;
  const vehicleName = `Xe nâng điện E2E ${runId}`;
  const vehicleSlug = `xe-nang-dien-e2e-${runId}`;
  const customer = `Khách nâng ${runId}`;

  // 1. Danh mục mới, slug để trống → server tự sinh từ tên.
  await page.goto("/admin/vehicle-categories");
  await page.getByRole("button", { name: "+ Thêm danh mục" }).click();
  const panel = drawer(page);
  await panel.getByLabel("Tên danh mục").fill(categoryName);
  await panel.getByRole("button", { name: "Lưu danh mục" }).click();
  await expect(toast(page, "Đã lưu danh mục.")).toBeVisible();
  const categoryRow = page.getByRole("row", { name: new RegExp(categoryName) });
  await expect(categoryRow.getByText(`/xe?loai=${categorySlug}`)).toBeVisible();

  // 2. Một xe công khai thuộc danh mục đó (form xe đã có E2E riêng ở vehicles.spec.ts).
  const created = await page.request.post("/api/admin/content/vehicles", {
    data: {
      slug: vehicleSlug,
      name: vehicleName,
      make: "Heli",
      category: categoryName,
      description: "Xe nâng điện dùng cho kiểm thử tự động.",
      artwork: "cargo",
      images: [],
      badge: "Kiểm thử",
      useCase: "Nâng hàng trong kho",
      highlights: ["Nâng 2,5 tấn"],
      knownDetails: [],
      isPublished: true,
    },
  });
  expect(created.status()).toBe(201);
  const vehicle = (await created.json()) as { id: string; categoryId: string };
  expect(vehicle.categoryId).toMatch(/^[0-9a-f-]{36}$/);

  // 3. Trang /xe: link ?loai= mở đúng nhóm mới, chỉ có xe vừa tạo.
  await page.goto(`/xe?loai=${categorySlug}`);
  await expect(page.getByRole("button", { name: new RegExp(`^${categoryName}`) })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText(`1 dòng xe trong nhóm ${categoryName}`)).toBeVisible();
  await expect(page.getByRole("link", { name: new RegExp(vehicleName) })).toBeVisible();

  // 4. Form liên hệ nhận xe (tra qua API) và chọn sẵn danh mục của xe.
  await page.goto(`/lien-he?xe=${vehicleSlug}`);
  await expect(page.getByText(`Xe đang quan tâm: ${vehicleName}`)).toBeVisible();
  await expect(page.getByLabel("Dòng xe quan tâm *")).toHaveValue(categoryName);
  await page.getByLabel("Họ và tên *").fill(customer);
  await page.getByLabel("Số điện thoại *").fill("0901 234 569");
  await page.locator("#contact-consent").check();
  await page.getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(page.getByText("Đã nhận yêu cầu.")).toBeVisible();

  // 5. Quản trị thấy yêu cầu với đúng dòng xe.
  await page.goto("/admin/contact-submissions");
  await page.getByLabel("Tìm trong yêu cầu liên hệ").fill(runId);
  const contactRow = page.getByRole("row", { name: new RegExp(customer) });
  await expect(contactRow.getByText(categoryName)).toBeVisible();

  // Dọn dữ liệu: xe, rồi danh mục (chỉ xóa được khi không còn xe).
  expect((await page.request.delete(`/api/admin/content/vehicles/${vehicle.id}`)).ok()).toBeTruthy();
  await page.goto("/admin/vehicle-categories");
  await page.getByRole("row", { name: new RegExp(categoryName) }).getByRole("button", { name: "Xóa" }).click();
  await confirmDialog(page, "Xóa");
  await expect(toast(page, "Đã xóa danh mục.")).toBeVisible();
});
