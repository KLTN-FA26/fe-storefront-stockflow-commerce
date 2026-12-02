"use client";

import { useEffect } from "react";

import { variantLabel } from "@/lib/catalog/variant-label";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import type { DesignableVariant } from "./new-design-dialog-products";

/**
 * One variant, named in words (volume, material) with its SKU small beside it (ruling R13: the SKU is the label a
 * design keeps).
 */
function VariantOption({ value, sku, label }: { value: string; sku: string; label: string }) {
  return (
    <Label className="border-border-default hover:bg-bg-subtle min-h-11 cursor-pointer gap-3 rounded-[var(--r-md)] border px-3 py-1.5 text-sm">
      <RadioGroupItem value={value} aria-label={label} />
      <span className="min-w-0 flex-1">
        <span className="text-ink-primary block font-medium break-words">{label}</span>
        {label !== sku ? (
          <span className="text-ink-tertiary block font-mono text-xs tabular-nums">{sku}</span>
        ) : null}
      </span>
    </Label>
  );
}

/**
 * The variants of the chosen product a design may start on (spec §6.3). The BE lists only those (on the storefront,
 * with an active template - 12 BR-02, Q11), so each can be picked; the value is the variant's storefront slug.
 */
export function VariantChoice({
  productTitle,
  variants,
  value,
  onChange,
}: {
  /** The product's title: a variant's name starts with it, so only what follows is shown. */
  productTitle?: string | undefined;
  variants: readonly DesignableVariant[];
  value: string | null;
  onChange: (slug: string) => void;
}) {
  // One variant is the only choice (R6): chosen for the customer.
  const sole = variants.length === 1 ? variants[0]!.slug : undefined;
  useEffect(() => {
    if (sole !== undefined && value === null) onChange(sole);
  }, [sole, value, onChange]);
  return (
    <fieldset className="space-y-2">
      <legend className="text-ink-primary text-sm font-medium">Quy cách</legend>
      <RadioGroup value={value ?? ""} onValueChange={onChange} aria-label="Quy cách">
        {variants.map((variant) => (
          <VariantOption
            key={variant.slug}
            value={variant.slug}
            sku={variant.sku}
            label={variantLabel(variant, productTitle)}
          />
        ))}
      </RadioGroup>
    </fieldset>
  );
}
