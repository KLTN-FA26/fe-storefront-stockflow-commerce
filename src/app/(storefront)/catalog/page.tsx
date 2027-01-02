import { Suspense } from "react";

import { CatalogLoading, CatalogScreen } from "@/features/catalog";

export default function CatalogPage() {
  return (
    // nuqs reads search params: Suspense keeps the rest of the route static.
    <Suspense fallback={<CatalogLoading />}>
      <CatalogScreen />
    </Suspense>
  );
}
