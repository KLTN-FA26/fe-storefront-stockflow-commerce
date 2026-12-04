"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { attributeText } from "../selectors";
import type { CatalogVariantDetail } from "../types";

/** Rows shown before "Xem thêm": the rest is folded, as on most shop pages. */
const FACTS_FOLDED = 6;

/**
 * Brand and category of the product, and the descriptive attributes of this variant (BE #493, ADR-0013). The values
 * are the variant's own, not its product's (kltn-docs 13 chốt lại 2026-12-04): two variants of one cup may show
 * different specs, and an attribute the variant has no value for is not sent. Each part shows only when the BE sends
 * it; nothing at all for an older BE. The category is text: the storefront has no category page to link to yet.
 */
export function ProductFacts({
  product,
}: {
  product: Pick<CatalogVariantDetail, "brand" | "category" | "attributes">;
}) {
  const facts = [
    ...(product.brand ? [{ label: "Thương hiệu", value: product.brand.name }] : []),
    ...(product.category ? [{ label: "Danh mục", value: product.category.name }] : []),
    ...(product.attributes ?? [])
      .map((attribute) => ({ label: attribute.name, value: attributeText(attribute) }))
      .filter((fact) => fact.value !== ""),
  ];
  const [expanded, setExpanded] = useState(false);
  if (facts.length === 0) return null;
  const shown = expanded ? facts : facts.slice(0, FACTS_FOLDED);
  return (
    <section aria-label="Thông số sản phẩm" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-ink-primary text-base font-semibold">Thông số sản phẩm</h2>
        {facts.length > FACTS_FOLDED ? (
          <Button
            type="button"
            variant="outline"
            aria-expanded={expanded}
            className="min-h-9 rounded-full px-4"
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded ? "Thu gọn" : "Xem thêm"}
            <ChevronDown
              aria-hidden
              className={
                expanded ? "size-4 rotate-180 transition-transform" : "size-4 transition-transform"
              }
            />
          </Button>
        ) : null}
      </div>
      <dl className="border-border-default divide-border-default divide-y overflow-hidden rounded-[var(--r-lg)] border text-sm">
        {shown.map((fact) => (
          <div key={fact.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <dt className="bg-bg-subtle text-ink-secondary px-3 py-2.5 font-medium">
              {fact.label}
            </dt>
            <dd className="bg-bg-surface text-ink-primary px-3 py-2.5">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
