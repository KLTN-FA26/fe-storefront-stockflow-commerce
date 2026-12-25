import { describeApiError, hasErrorCode } from "@/lib/api/describe-error";

const MESSAGE_BY_CODE: Record<string, string> = {
  UNAUTHORIZED: "Vui lòng đăng nhập để xem sản phẩm.",
  FORBIDDEN: "Chỉ tài khoản khách hàng đã kích hoạt mới xem được danh mục.",
  NOT_FOUND: "Sản phẩm không còn khả dụng.",
  PRICE_NOT_AVAILABLE: "Sản phẩm tạm thời chưa có giá.",
};

/** Customer-facing text for any failure reaching the catalog UI. */
export const describeCatalogError = (error: unknown) => describeApiError(error, MESSAGE_BY_CODE);

/** Product missing, unpublished, or unknown slug (BE answers 404 NOT_FOUND for all three). */
export const isProductNotFound = (error: unknown) => hasErrorCode(error, "NOT_FOUND");
