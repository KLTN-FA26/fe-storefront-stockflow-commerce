import { redirect } from "next/navigation";

import { STORE_ROUTES } from "@/constants";

/**
 * Old /catalog/{slug} product URL: products have no page since the storefront went by variant (kltn-docs 13 chốt lại
 * 2026-12-02); the link goes to the catalogue (Q5). Any static /catalog/<page> takes precedence over this segment.
 */
export default function LegacyProductPage() {
  redirect(STORE_ROUTES.catalog.list);
}
