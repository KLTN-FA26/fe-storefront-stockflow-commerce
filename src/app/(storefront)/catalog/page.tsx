import { Suspense } from "react";

import { CatalogLoading } from "@/features/catalog";

import { CatalogWithFacts } from "./catalog-with-facts";

export default function CatalogPage() {
  return (
    // nuqs reads search params: Suspense keeps the rest of the route static.
    <Suspense fallback={<CatalogLoading />}>
      <CatalogWithFacts />
    </Suspense>
  );
}
