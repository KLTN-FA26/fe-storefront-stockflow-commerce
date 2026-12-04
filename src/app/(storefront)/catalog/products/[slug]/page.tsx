import { redirect } from "next/navigation";

import { STORE_ROUTES } from "@/constants";

/**
 * Old product page: the storefront shows variants since kltn-docs 13 chốt lại 2026-12-02, and a product has no page
 * nor slug of its own. Its links only ever existed on dev, so they go to the catalogue (Q5), not to a variant.
 */
export default function OldProductPage() {
  redirect(STORE_ROUTES.catalog.list);
}
