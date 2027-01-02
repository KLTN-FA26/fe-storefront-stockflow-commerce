import { RichTextView } from "@/components/shared";
import { DeskBack, DeskCover, DeskTitle } from "@/components/storefront/desk/desk-page";
import { ImageGallery } from "@/components/storefront/image-gallery";
import { STORE_ROUTES } from "@/constants";
import { goodsSize, goodsTitle, withFigures } from "@/lib/catalog/goods-words";

import { kindAnchor, kindIdOf, kindName } from "../kinds";
import { descriptionPlace, sortedImages } from "../selectors";

import type { CatalogGallery, CatalogVariantDetail } from "../types";
import type { ReactNode } from "react";

/** The right side of the cover, the page's second column, as tall as the words beside it; on a phone over them. */
export const productSide =
  "mb-6 h-88 lg:absolute lg:top-7 lg:right-[var(--page-x)] lg:bottom-10 lg:mb-0 lg:h-auto lg:w-[calc(50%-var(--page-x))]";

/** The left side, tall enough for the product to be seen large. */
export const wordSide = "flex flex-col lg:min-h-[34rem] lg:w-[50%] lg:pr-10";

/** What the variant is and what to do with it, beside the thing itself. */
export function VariantCover({
  variant,
  gallery,
  galleryLoading,
  least,
  pricedBy,
  actions,
}: {
  variant: CatalogVariantDetail;
  gallery: CatalogGallery | undefined;
  galleryLoading: boolean;
  /** The fewest that are worth printing, a sentence, when the print configuration says it. */
  least?: ReactNode;
  /** What its price depends on: there is none here (13 BR-04). */
  pricedBy: string;
  actions: ReactNode;
}) {
  const kind = kindIdOf(variant);
  const title = goodsTitle(variant.title, variant.sku);
  return (
    <DeskCover
      aside={
        <ImageGallery
          // Another variant begins with its first picture again.
          key={variant.slug}
          images={sortedImages(gallery).map((image) => ({
            src: image.url,
            alt: image.altText ?? title,
          }))}
          said={[variant.sku, variant.title]}
          size={goodsSize(variant.title, variant.sku)}
          loading={galleryLoading}
          className={productSide}
        />
      }
    >
      <div className={wordSide}>
        <DeskBack href={STORE_ROUTES.catalog.kind(kindAnchor(kind))}>
          {kind === "OTHER" ? "Danh mục đặt in" : kindName(kind)}
        </DeskBack>
        {/* The words stand in the middle of the picture's height, whether there are few of them or many. */}
        <div className="my-auto space-y-6 pb-4">
          <div>
            <DeskTitle className="text-balance">{withFigures(title)}</DeskTitle>
            <p className="text-note text-ink-secondary mt-1">Mã hàng {variant.sku}</p>
          </div>
          {descriptionPlace(variant.descriptionHtml) === "lead" ? (
            <RichTextView
              html={variant.descriptionHtml}
              className="text-read [&_p]:text-ink-primary max-w-[32em] text-pretty"
            />
          ) : null}
          <div>
            <p className="text-support max-w-[36em] text-pretty">
              {least}
              {pricedBy}
            </p>
            <div className="mt-4 flex min-h-13 flex-wrap items-center gap-3">{actions}</div>
          </div>
        </div>
      </div>
    </DeskCover>
  );
}
