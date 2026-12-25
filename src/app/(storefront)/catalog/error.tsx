"use client";

import { CatalogRouteError } from "@/features/catalog/components/route-error";

export default function CatalogError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <CatalogRouteError
      title="Danh mục đặt in"
      heading="Chưa mở được sản phẩm"
      error={error}
      retry={retry}
    />
  );
}
