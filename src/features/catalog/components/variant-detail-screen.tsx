"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { goodsTitle } from "@/lib/catalog/goods-words";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

import { isProductNotFound } from "../errors";
import { useCatalogVariant, useCatalogVariantGallery } from "../queries";
import { descriptionPlace, factsOf, untoldFacts } from "../selectors";
import { CatalogCover } from "./catalog-cover";
import { CatalogLoadError, SignInRequired, catalogBody } from "./catalog-states";
import { PrintTerms, type VariantPrint } from "./print-terms";
import { ProductWords } from "./product-facts";
import { SimilarGoods } from "./similar-goods";
import { VariantCover } from "./variant-cover";
import { VariantLoading, VariantUnavailable } from "./variant-states";

import type { ReactNode } from "react";
import type { CatalogVariantDetail } from "../types";

/**
 * A variant's page (kltn-docs 13 §4.4, chốt lại 2026-12-02): the storefront shows variants, not products. The other
 * variants of its product (`siblings`) are picked beside its name; each is a page of its own (BR-19), so a pick opens
 * that page. A slug no longer on the storefront shows "no longer available" with its product's other variants (Q8). No
 * price and no stock (13 BR-04, BR-11).
 */
export function VariantDetailScreen({
  slug,
  renderDesignEntry,
  withPrint,
}: {
  slug: string;
  /** The design feature's actions for this variant, composed by the page: catalog never imports design. */
  renderDesignEntry?: (variant: CatalogVariantDetail) => ReactNode;
  /**
   * Draws with what the print configuration says of this variant, composed by the page from two other features; draws
   * nothing for a variant it says nothing of.
   */
  withPrint?: (
    variant: CatalogVariantDetail,
    draw: (print: VariantPrint) => ReactNode,
  ) => ReactNode;
}) {
  const signedIn = useSignedIn();
  const enabled = signedIn === true;
  const variant = useCatalogVariant(slug, enabled);
  // Asked only once the variant answered: until then no other picture stands in for its photographs.
  const gallery = useCatalogVariantGallery(slug, enabled && variant.isSuccess);

  if (signedIn === undefined || (enabled && variant.isPending)) return <VariantLoading />;
  if (!signedIn) return <SignInRequired from={STORE_ROUTES.catalog.detail(slug)} />;
  if (isProductNotFound(variant.error)) return <VariantUnavailable slug={slug} />;
  const { data } = variant;
  if (!data) {
    return (
      <div data-full="">
        <CatalogCover title="Danh mục đặt in" />
        <div className={catalogBody}>
          <CatalogLoadError
            title="Chưa mở được sản phẩm này"
            error={variant.error}
            onRetry={() => void variant.refetch()}
            retrying={variant.isFetching}
          />
        </div>
      </div>
    );
  }

  const designable = data.kind === "CUSTOMIZABLE";
  const facts = untoldFacts(factsOf(data), goodsTitle(data.title, data.sku));
  const described = descriptionPlace(data.descriptionHtml) === "section";
  const printed = (draw: (print: VariantPrint) => ReactNode) =>
    designable ? withPrint?.(data, draw) : null;
  return (
    <div data-full="">
      <VariantCover
        variant={data}
        gallery={gallery.data}
        galleryLoading={gallery.isPending}
        pricedBy={
          designable
            ? "Chúng tôi báo giá theo thùng, tùy thiết kế và số lượng."
            : "Chúng tôi báo giá theo thùng, tùy số lượng."
        }
        least={printed(({ least }) => (least ? `Nên đặt từ ${formatNumber(least)} cái. ` : null))}
        actions={
          (designable && renderDesignEntry?.(data)) || (
            <Link
              href={STORE_ROUTES.chat.about("VARIANT", data.variantId)}
              className={cta({ size: "screen" })}
            >
              Hỏi báo giá
            </Link>
          )
        }
      />
      <div className={cn(catalogBody, "space-y-16")}>
        {/* What is known with the variant on the left; the print configuration answers later, beside it. Whichever of the
            two is alone has the whole width. */}
        <div className="grid items-start gap-x-16 gap-y-12 lg:grid-cols-2 [&:has(>:empty)>*]:col-span-full [&:not(:has(>:not(:empty)))]:hidden [&>:only-child]:col-span-full">
          {facts.length > 0 || described ? (
            <ProductWords html={described ? data.descriptionHtml : null} facts={facts} />
          ) : null}
          <div className="empty:hidden">
            {printed(({ terms, note }) => (
              <PrintTerms terms={terms} note={note} />
            ))}
          </div>
        </div>
        <SimilarGoods variant={data} />
      </div>
    </div>
  );
}
