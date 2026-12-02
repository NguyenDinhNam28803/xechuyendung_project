/** Tag cache của nội dung công khai (dùng ở app/lib/content.ts và BFF quản trị). */
export const contentTags = {
  vehicles: "vehicles",
  vehicleCategories: "vehicle-categories",
  articles: "articles",
  legalResources: "legal-resources",
} as const;

/**
 * Tag cần xóa sau một thao tác ghi thành công qua BFF, theo phân đoạn đầu của
 * đường dẫn quản trị. Đổi tên danh mục đổi luôn tên trên xe, nên xóa cả hai.
 * Yêu cầu liên hệ, tài khoản, 2FA, ảnh... không hiện trên trang công khai.
 */
export function tagsForAdminWrite(path: string[]): string[] {
  switch (path[0]) {
    case "vehicles":
      return [contentTags.vehicles];
    case "vehicle-categories":
      return [contentTags.vehicleCategories, contentTags.vehicles];
    case "articles":
      return [contentTags.articles];
    case "legal-resources":
      return [contentTags.legalResources];
    case "import-defaults":
      return [contentTags.vehicles, contentTags.vehicleCategories, contentTags.articles];
    default:
      return [];
  }
}
