"use client";

import { VariantDetailScreen } from "@/features/catalog";
import { DesignEntry, isPrintConfigUsable, usePrintConfig } from "@/features/product-design";
import { ProductPrintTerms } from "@/features/site-info/components/product-print-terms";

import type { ReactNode } from "react";

/** Only while the variant takes a design: the same rule as its design button (`DesignEntry`). */
function WhenDesignable({ variantSlug, children }: { variantSlug: string; children: ReactNode }) {
  const config = usePrintConfig(variantSlug, true);
  return config.data && isPrintConfigUsable(config.data) ? children : null;
}

/** The print methods the variant's template offers (design feature), with their figures from the print facts. */
function VariantPrintTerms({ variantSlug }: { variantSlug: string }) {
  const config = usePrintConfig(variantSlug, true);
  const methodCodes = config.data?.printOptions.map((option) => option.methodCode);
  return <ProductPrintTerms methodCodes={methodCodes} />;
}

/**
 * The variant page composes the design feature's entry into the catalog screen. A render prop
 * cannot cross from a Server Component, so this small client module holds it. The catalog screen
 * shows the entry only for a customizable product, which its purchase panel already quotes
 * through "Chat tư vấn": the entry does not offer the chat a second time.
 */
export function VariantWithDesign({ slug }: { slug: string }) {
  return (
    <VariantDetailScreen
      slug={slug}
      renderDesignEntry={(variant) => (
        <DesignEntry
          variantSlug={variant.slug}
          variantId={variant.variantId}
          withSalesChat={false}
        />
      )}
      renderWhenDesignable={(variant, children) => (
        <WhenDesignable variantSlug={variant.slug}>{children}</WhenDesignable>
      )}
      renderPrintTerms={(variant) => <VariantPrintTerms variantSlug={variant.slug} />}
    />
  );
}
