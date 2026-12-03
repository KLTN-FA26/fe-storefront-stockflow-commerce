"use client";

import { VariantSelector } from "@/components/storefront/variant-selector";
import { normalizeSku } from "@/lib/catalog/schemas";
import { variantLabel } from "@/lib/catalog/variant-label";

import { valueOn, variantAxes, variantForPick } from "../selectors";
import type { CatalogVariant } from "../types";

/**
 * Picks the variant (quy cách) axis by axis - "Dung tích", then "Màu"… - from the values the BE sends per variant
 * (BE #493). A BE without axes, or variants that do not all carry every axis, get the plain list of variants, named
 * by their name when the BE sends one ("Quy cách", the one word docs 13 uses). A variant has no stock (13 BR-11): only a
 * combination no variant exists for is disabled.
 */
export function VariantPicker({
  variants,
  sku,
  onSkuChange,
  productTitle,
}: {
  variants: CatalogVariant[];
  sku: string;
  onSkuChange: (sku: string) => void;
  /** The product's title, so a variant's name is shown without it (see `variantLabel`). */
  productTitle?: string;
}) {
  const current = variants.find((v) => normalizeSku(v.sku) === normalizeSku(sku));
  const axes = variantAxes(variants);
  const missing = (variant: CatalogVariant | undefined) => !variant;

  if (axes.length === 0) {
    return variants.length > 1 ? (
      <VariantSelector
        label="Quy cách"
        value={sku}
        onChange={onSkuChange}
        options={variants.map((variant) => ({
          id: variant.sku,
          label: variantLabel(variant, productTitle),
          disabled: missing(variant),
        }))}
      />
    ) : null;
  }
  return (
    <div className="space-y-4">
      {axes.map((axis) => (
        <VariantSelector
          key={axis.code}
          label={axis.name}
          value={valueOn(current, axis.code) ?? ""}
          onChange={(valueCode) => {
            const next = variantForPick(variants, current, axis.code, valueCode);
            if (next) onSkuChange(next.sku);
          }}
          options={axis.values.map((value) => ({
            id: value.code,
            label: value.label,
            disabled: missing(variantForPick(variants, current, axis.code, value.code)),
          }))}
        />
      ))}
    </div>
  );
}
