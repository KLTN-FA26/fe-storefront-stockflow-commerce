import { goodsLook } from "@/components/storefront/desk/goods";
import { goodsPhoto } from "@/lib/catalog/goods-photo";

import type { Goods } from "@/components/storefront/desk/cover-goods";
import type { Design } from "../types";
import type { DesignableCatalogue } from "./new-design-dialog-products";

type Drawn = Pick<Design, "previewUrl" | "product" | "variant">;

/**
 * What a design looks like: its own preview, else the bare product it is drawn on. The product is told from what we call
 * it, never from the design's name: a customer's "Ly và túi Tết" on a cup is still a cup.
 */
export const goodsOf = ({ previewUrl, product, variant }: Drawn): Goods => ({
  said: [variant.sku, product.title, variant.label],
  src: previewUrl,
});

/**
 * On whatever holds pictures of designs: a drawing brings its own air in its square, so it is never taller than its pane,
 * or the rim and the foot would touch the pane's edges. The bare goods (their shade beside them) stand as they are.
 */
export const designPanes = "[&_img:only-child]:max-h-full";

const RANK: Record<Design["status"], number> = {
  APPROVED: 0,
  PENDING_REVIEW: 1,
  SALES_REVIEW: 1,
  DRAFT: 2,
  ARCHIVED: 3,
};

/** The designs as they are shown to stand for their project: the approved first, and one that is drawn before a bare one. */
export const inShowOrder = <T extends Pick<Design, "status" | "previewUrl">>(
  designs: readonly T[],
): T[] =>
  [...designs].sort(
    (a, b) =>
      RANK[a.status] - RANK[b.status] ||
      Number(b.previewUrl !== null) - Number(a.previewUrl !== null),
  );

/** Our six products bare, for a project that has none yet: the cups first, a bag among the first three. */
export const BARE_GOODS = [
  "Ly giấy trắng",
  "Túi giấy kraft nâu",
  "Ly nhựa PET trong",
  "Ly giấy kraft",
  "Túi giấy kraft trắng",
  "Ly nhựa PP mờ",
] as const;

/**
 * The catalogue for the dialog that starts a design, which shows one picture per product: our photograph of the bare
 * goods where the shop has none of its own.
 */
export function withPictures(catalogue: DesignableCatalogue): DesignableCatalogue {
  if (catalogue.status !== "ready") return catalogue;
  return {
    ...catalogue,
    products: catalogue.products.map((product) => ({
      ...product,
      variants: product.variants.map((variant) => ({
        ...variant,
        image:
          goodsPhoto(variant.image) ??
          goodsPhoto(product.image) ??
          goodsLook(variant.sku, product.title, variant.name).picture,
      })),
    })),
  };
}
