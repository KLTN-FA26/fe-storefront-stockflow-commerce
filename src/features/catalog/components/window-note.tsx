import { CATALOG_RESULT_WINDOW } from "../schemas";

import type { CatalogSort } from "../sorts";

/** The BE counts no further than its window: a total that reaches it means "at least" (SCRUM-170). */
export const isWindowFull = (total: number | undefined) =>
  total !== undefined && total >= CATALOG_RESULT_WINDOW;

/**
 * Which 500 are shown when there are more. With a text they are the best matches; without one, the first by the chosen
 * order (listAll: title or newest).
 */
export function WindowNote({ query, sort }: { query?: string | undefined; sort: CatalogSort }) {
  return (
    <p className="text-note text-ink-secondary mt-12">
      Chỉ hiện {CATALOG_RESULT_WINDOW}{" "}
      {query
        ? "kết quả khớp nhất. Quý khách thêm từ khóa để thu hẹp."
        : `sản phẩm ${sort === "title" ? "đầu tiên theo tên" : "mới nhất"}. Quý khách tìm theo tên hoặc mã hàng để xem thêm.`}
    </p>
  );
}
