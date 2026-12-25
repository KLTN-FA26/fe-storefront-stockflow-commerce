"use client";

import type { ReactNode } from "react";

import { STORE_ROUTES } from "@/constants";
import { RichTextView, Skeleton } from "@/components/shared";
import { ImageGallery } from "@/components/storefront/image-gallery";
import { PageShell } from "@/components/storefront/layout";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import { isProductNotFound } from "../errors";
import { useCatalogVariant, useCatalogVariantGallery } from "../queries";
import { sortedImages } from "../selectors";
import type { CatalogVariantDetail } from "../types";
import { CatalogLoadError, SignInRequired } from "./catalog-states";
import { MarketReferencePrice } from "./market-reference-price";
import { OrderPromiseBanner } from "./order-promise-banner";
import { ProductFacts } from "./product-facts";
import { ProductPurchasePanel } from "./product-purchase-panel";
import { VariantUnavailable } from "./variant-unavailable";

function ProductSkeleton() {
  return (
    <div role="status" aria-label="Đang tải sản phẩm" className="grid gap-6 lg:grid-cols-2">
      <Skeleton className="aspect-square w-full rounded-[var(--r-lg)]" />
      <div className="space-y-4">
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}

/**
 * A variant's page (kltn-docs 13 §4.4, chốt lại 2026-12-02): the storefront shows variants, not products. The other
 * variants of its product on the storefront (`siblings`) are picked axis by axis; each is a page of its own, so a pick
 * opens that page. A slug no longer on the storefront shows "no longer available" with its product's other variants
 * (Q8). No price and no stock (13 BR-04, BR-11).
 */
export function VariantDetailScreen({
  slug,
  renderDesignEntry,
  renderWhenDesignable,
  renderPrintTerms,
}: {
  slug: string;
  /** The design feature's entry for this variant, composed by the page: catalog never imports design. */
  renderDesignEntry?: (variant: CatalogVariantDetail) => ReactNode;
  /** Shows the children only while this variant takes a design; without it they always show. */
  renderWhenDesignable?: (variant: CatalogVariantDetail, children: ReactNode) => ReactNode;
  /** Quantity and printing time per print method of this variant, composed by the page from two other features. */
  renderPrintTerms?: (variant: CatalogVariantDetail) => ReactNode;
}) {
  const signedIn = useSignedIn();
  const enabled = signedIn === true;
  const variant = useCatalogVariant(slug, enabled);
  const gallery = useCatalogVariantGallery(slug, enabled && variant.isSuccess);

  if (signedIn === undefined || (enabled && variant.isPending))
    return (
      <PageShell>
        <ProductSkeleton />
      </PageShell>
    );
  if (!signedIn) {
    return (
      <PageShell>
        <SignInRequired from={STORE_ROUTES.catalog.detail(slug)} />
      </PageShell>
    );
  }
  if (isProductNotFound(variant.error)) {
    return (
      <PageShell>
        <VariantUnavailable slug={slug} />
      </PageShell>
    );
  }
  const data = variant.data;
  if (!data) {
    return (
      <PageShell>
        <CatalogLoadError
          title="Không tải được sản phẩm"
          error={variant.error}
          onRetry={() => void variant.refetch()}
          retrying={variant.isFetching}
        />
      </PageShell>
    );
  }

  const images = sortedImages(gallery.data).map((image) => ({
    src: image.url,
    alt: image.altText ?? data.title,
  }));

  return (
    <PageShell>
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-10">
        <div className="lg:sticky lg:top-[var(--sticky-top)] lg:self-start">
          {/* The gallery is asked only once the variant answered: until then no drawing stands in for the photos. */}
          <ImageGallery
            key={data.slug}
            images={images}
            productName={data.title}
            loading={gallery.isPending}
          />
        </div>
        <div className="min-w-0 space-y-5">
          <h1 className="font-display text-ink-primary text-2xl font-bold tracking-tight sm:text-3xl">
            {data.title}
          </h1>
          <ProductPurchasePanel
            sku={data.sku}
            brandName={data.brand?.name}
            designEntry={data.kind === "CUSTOMIZABLE" ? renderDesignEntry?.(data) : undefined}
            whenDesignable={
              renderWhenDesignable ? (children) => renderWhenDesignable(data, children) : undefined
            }
            chatHref={STORE_ROUTES.chat.about("VARIANT", data.variantId)}
          />
        </div>
      </section>
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-10">
        {/* Level with the table, under the specs' title row (36px button + 12px gap); it does not grow with "Xem thêm". */}
        <div className="lg:mt-12 lg:self-start">
          <OrderPromiseBanner />
        </div>
        <ProductFacts product={data} />
      </section>
      <section className="grid gap-6 lg:grid-cols-2 lg:gap-10 [&:empty]:hidden">
        {data.kind === "CUSTOMIZABLE" ? renderPrintTerms?.(data) : null}
        <MarketReferencePrice variant={data} />
      </section>
      <section
        aria-labelledby="variant-description-title"
        className="border-border-default bg-bg-surface space-y-2 rounded-[var(--r-lg)] border p-4 shadow-[var(--sh-sm)] sm:p-6"
      >
        <h2 id="variant-description-title" className="text-ink-primary text-base font-semibold">
          Mô tả
        </h2>
        <RichTextView html={data.descriptionHtml} className="text-sm sm:text-base" />
      </section>
    </PageShell>
  );
}
