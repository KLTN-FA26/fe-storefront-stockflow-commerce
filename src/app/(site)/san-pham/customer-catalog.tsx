"use client";

import { SITE_PAGES } from "@/constants/site-pages";
import { CatalogScreen } from "@/features/catalog";

import CatalogLayout from "../../(storefront)/catalog/layout";

/** The catalogue as the products page of a customer. */
export function CustomerCatalog() {
  return (
    <CatalogLayout>
      <CatalogScreen title={SITE_PAGES.products.label} />
    </CatalogLayout>
  );
}
