"use client";

import { CatalogRouteError } from "@/features/catalog/components/route-error";

export default function SearchError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <CatalogRouteError
      title="Tìm sản phẩm"
      heading="Chưa tải được kết quả tìm kiếm"
      error={error}
      retry={retry}
    />
  );
}
