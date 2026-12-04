"use client";

import { Alert, Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/cn";

import { describeDesignError } from "../errors";
import { Thumbnail } from "./design-card";
import { RetryButton } from "./design-list-states";

/** A variant a design may start on: its storefront page and SKU, and its name (volume, material) when it has one. */
export type DesignableVariant = {
  slug: string;
  sku: string;
  name: string | null;
  /** The variant's picture, when it has one. */
  image?: string | null;
};

/**
 * A printable product and the variants a design may start on (BE `GET /catalog/designable-products`, kltn-docs 13
 * §4.5, Q11: the BE groups and keeps only variants on the storefront with an active template).
 */
export type DesignableProduct = {
  productId: string;
  title: string;
  variants: DesignableVariant[];
  /** The product's cover picture, when it has one. */
  image?: string | null;
};

/** The catalogue's further pages; `null` at its end. */
export type MoreProducts = { onLoad: () => void; loading: boolean; error: unknown };

/**
 * What the page gives the dialog: the catalogue's printable products for the text searched, once
 * they are loaded, and how to search it (server-side). The dialog calls `onSearch` when it opens
 * (`""`), once typing stops, and with `null` when it closes: the page reads the catalogue only
 * while the dialog is open.
 */
export type DesignableCatalogue = {
  onSearch: (text: string | null) => void;
  /**
   * The variants of one product a design can be copied to, read on demand: "Nhân bản sang quy cách khác" offers the
   * other variants of a design's product, which the product list above does not cover (it is read only while "Thiết
   * kế mới" is open). Without it nothing is offered.
   */
  variantsOf?: (productId: string, signal?: AbortSignal) => Promise<readonly DesignableVariant[]>;
} & (
  | { status: "loading" }
  | { status: "error"; error: unknown; onRetry: () => void; retrying: boolean }
  | {
      status: "ready";
      products: DesignableProduct[];
      /** The products of the previous search, still shown while this one loads. */
      stale: boolean;
      more: MoreProducts | null;
    }
);

/** A variant as the dialog lists it: with what it needs of its product (the name it falls back on, the picture). */
export type ListedVariant = DesignableVariant & {
  productTitle: string;
  productImage: string | null;
};

/** Every variant of the products read, in their order: the storefront sells variants (kltn-docs 13, 2026-12-02). */
export const listedVariants = (products: readonly DesignableProduct[]): ListedVariant[] =>
  products.flatMap((product) =>
    product.variants.map((variant) => ({
      ...variant,
      productTitle: product.title,
      productImage: product.image ?? null,
    })),
  );

/** The variant's name as the storefront shows it (the BE names it after its product); its product's title without one. */
export const variantTitle = (variant: ListedVariant) => variant.name ?? variant.productTitle;

const GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5";

function VariantsLoading() {
  return (
    <div role="status" aria-label="Đang tải danh sách sản phẩm" className={GRID}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="aspect-[3/4] w-full rounded-[var(--r-lg)]" />
      ))}
    </div>
  );
}

/** One variant as a tile: its picture (its product's without one), its name and SKU; the radio at the corner. */
function VariantTile({ variant, checked }: { variant: ListedVariant; checked: boolean }) {
  const title = variantTitle(variant);
  return (
    <Label
      className={cn(
        "bg-bg-surface flex h-full cursor-pointer flex-col items-stretch gap-0 overflow-hidden rounded-[var(--r-lg)] border transition-shadow hover:shadow-[var(--sh-md)]",
        checked ? "border-accent ring-accent ring-1" : "border-border-default",
      )}
    >
      <span className="bg-bg-subtle relative block aspect-square">
        <Thumbnail src={variant.image ?? variant.productImage} alt="" />
        <RadioGroupItem
          value={variant.slug}
          aria-label={`${title} (${variant.sku})`}
          className="bg-bg-surface absolute top-2.5 right-2.5 size-5"
        />
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-ink-primary line-clamp-2 text-sm leading-snug font-semibold break-words">
          {title}
        </span>
        <span className="text-ink-tertiary font-mono text-xs break-all tabular-nums">
          {variant.sku}
        </span>
      </span>
    </Label>
  );
}

/**
 * The variants a design may start on, as picture tiles to pick one from; while the first page loads, when it failed,
 * and "Xem thêm" for the next page. Nothing shown yet while the next page or a new search is read is still loading,
 * never "no match".
 */
export function VariantGrid({
  catalogue,
  value,
  onChange,
}: {
  catalogue: DesignableCatalogue;
  /** The chosen variant's storefront slug. */
  value: string | null;
  onChange: (variant: ListedVariant) => void;
}) {
  if (catalogue.status === "loading") return <VariantsLoading />;
  if (catalogue.status === "error") {
    return (
      <div className="space-y-2">
        <Alert tone="danger" title="Không tải được danh sách sản phẩm">
          {describeDesignError(catalogue.error)}
        </Alert>
        <RetryButton onRetry={catalogue.onRetry} retrying={catalogue.retrying} />
      </div>
    );
  }
  const { products, stale, more } = catalogue;
  const variants = listedVariants(products);
  const waiting = variants.length === 0 && (stale || more?.loading === true);
  return (
    <div className="space-y-3">
      <RadioGroup
        value={value ?? ""}
        onValueChange={(slug) => {
          const next = variants.find((variant) => variant.slug === slug);
          if (next) onChange(next);
        }}
        aria-label="Sản phẩm in được"
        aria-busy={stale}
        className={cn(GRID, stale && "opacity-60")}
      >
        {variants.map((variant) => (
          <VariantTile key={variant.slug} variant={variant} checked={variant.slug === value} />
        ))}
      </RadioGroup>
      {variants.length === 0 && more === null && !stale ? (
        <p className="text-ink-tertiary py-2 text-sm">Không tìm thấy sản phẩm phù hợp.</p>
      ) : null}
      {waiting ? <VariantsLoading /> : null}
      {more?.error ? (
        <Alert tone="danger" title="Không tải thêm được sản phẩm">
          {describeDesignError(more.error)}
        </Alert>
      ) : null}
      {more && !waiting ? (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full rounded-[var(--r-md)]"
          disabled={more.loading}
          onClick={more.onLoad}
        >
          {more.loading ? "Đang tải thêm…" : "Xem thêm"}
        </Button>
      ) : null}
    </div>
  );
}
