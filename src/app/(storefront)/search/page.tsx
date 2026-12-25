import { Suspense } from "react";
import type { Metadata } from "next";

import { SearchLoading, SearchScreen } from "@/features/catalog";

// Static, so the shell renders at once. A per-text tab title would need generateMetadata, i.e. a
// server render per search; a <title> from the client loses to the metadata title.
export const metadata: Metadata = { title: "Tìm kiếm" };

/** /search?q= — catalog search (SCRUM-469); /catalog?q= redirects here (next.config.ts). */
export default function SearchPage() {
  return (
    // nuqs reads search params: Suspense keeps the rest of the route static.
    <Suspense fallback={<SearchLoading />}>
      <SearchScreen />
    </Suspense>
  );
}
