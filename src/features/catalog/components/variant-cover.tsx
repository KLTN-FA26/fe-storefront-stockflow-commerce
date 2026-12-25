import { RichTextView } from "@/components/shared";
import { DeskBack, DeskCover, DeskTitle } from "@/components/storefront/desk/desk-page";
import { ImageGallery } from "@/components/storefront/image-gallery";
import { STORE_ROUTES } from "@/constants";
import { goodsSize, goodsTitle, withFigures } from "@/lib/catalog/goods-words";

import { kindAnchor, kindIdOf, kindName } from "../kinds";
import { marketPriceOf } from "../market-price";
import { descriptionPlace, sortedImages } from "../selectors";
import { siblingAxes } from "../siblings";
import { MarketReferencePrice } from "./market-reference-price";
import { SiblingPicker } from "./sibling-picker";

import type { CatalogGallery, CatalogVariantDetail } from "../types";
import type { ReactNode } from "react";

/** The right side of the cover, from the page's second column out to the window's edge, the whole height of it; on a phone a band over the words. */
export const productSide =
  "-mx-4 -mt-7 mb-6 h-80 sm:-mx-6 lg:absolute lg:inset-y-0 lg:right-[calc((100%-100vw)/2)] lg:mx-0 lg:my-0 lg:h-auto lg:w-[calc(50%-2rem+(100vw-100%)/2)]";

/** The left side, tall enough for the product to be seen large. */
export const wordSide = "flex flex-col lg:min-h-[30rem] lg:w-[50%] lg:pr-6";

/** What the variant is, its product's other variants, and what to do with it, beside the thing itself. */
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
  const market = marketPriceOf(variant);
  const title = goodsTitle(variant.title, variant.sku);
  return (
    <DeskCover
      tone="ochre"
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
        <DeskBack href={`${STORE_ROUTES.catalog.kind(kindAnchor(kind))}&size=${variant.slug}`}>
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
          {siblingAxes(variant).map((axis) => (
            <SiblingPicker key={axis.name} axis={axis} productName={variant.productName} />
          ))}
          {market ? <MarketReferencePrice row={market} /> : null}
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
