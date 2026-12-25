"use client";

import Link from "next/link";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";

import { APP_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { PageNotice } from "@/components/storefront/page-notice";

import { describeCatalogError } from "../errors";
import { CatalogCover } from "./catalog-cover";
import { catalogBody } from "./catalog-states";

/**
 * The route error boundary of the catalogue pages. "Thử lại" first clears the failed queries,
 * or the re-render would meet the same cached error and show this page again.
 */
export function CatalogRouteError({
  title,
  heading,
  error,
  retry,
}: {
  title: string;
  heading: string;
  error: Error;
  retry: () => void;
}) {
  const queries = useQueryErrorResetBoundary();
  return (
    <div data-full="">
      <CatalogCover title={title} />
      <div className={catalogBody}>
        <PageNotice
          title={heading}
          onRetry={() => {
            queries.reset();
            retry();
          }}
          action={
            <Link href={APP_ROUTES.home} className={cta({ look: "outline" })}>
              Về trang chủ
            </Link>
          }
        >
          {describeCatalogError(error)}
        </PageNotice>
      </div>
    </div>
  );
}
