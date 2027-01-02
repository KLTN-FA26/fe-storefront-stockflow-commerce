"use client";

import { lazy, Suspense } from "react";

import { contentContainer } from "@/components/storefront/content/page-frame";
import { useSignedIn } from "@/lib/auth/use-signed-in";

const Catalog = lazy(() =>
  import("./customer-catalog").then((module) => ({ default: module.CustomerCatalog })),
);

function Waiting() {
  return (
    <div role="status" aria-label="Đang tải sản phẩm" className={contentContainer}>
      <div
        aria-hidden="true"
        className="grid min-h-screen animate-pulse grid-cols-2 content-start gap-4 pt-28 motion-reduce:animate-none lg:grid-cols-4"
      >
        {Array.from({ length: 8 }, (_, place) => (
          <div key={place} className="bg-bg-muted h-56 rounded-[var(--r-md)] lg:h-72" />
        ))}
      </div>
    </div>
  );
}

/** Its queries, axios and schemas come for a customer alone, not for every visitor of this public page. */
export function CustomerCatalogLive() {
  if (!useSignedIn()) return <Waiting />;
  return (
    <Suspense fallback={<Waiting />}>
      <Catalog />
    </Suspense>
  );
}
