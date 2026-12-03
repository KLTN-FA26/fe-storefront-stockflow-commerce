"use client";

import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";

import { designKeys, useDesignDocument, useDesignPrintConfig, usePrintConfigs } from "../queries";
import { isPrintConfigUsable } from "../selectors";
import type { Design, DesignDocumentRecord, PrintConfig } from "../types";
import type { DesignableVariant } from "./new-design-dialog-products";

/**
 * The variants of a product a design can be copied to, read on demand by the page that knows the catalogue: the
 * product's group of `GET /catalog/designable-products` (kltn-docs 12 §4.7, Q11).
 */
export type ProductVariantsLoader = (
  productId: string,
  signal?: AbortSignal,
) => Promise<readonly DesignableVariant[]>;

/** A variant a design can be copied to: another one of its product that takes designs. */
export type CloneTarget = { sku: string; name: string | null; config: PrintConfig };

export type CloneTargets =
  /** No catalogue to ask for the variants, or the design's own template cannot be read. */
  | { status: "unavailable" }
  | { status: "loading" }
  | { status: "error"; error: unknown; retry: () => void; retrying: boolean }
  | {
      status: "ready";
      targets: CloneTarget[];
      /** What the copy is re-fitted from: the design's own template and document. */
      source: { config: PrintConfig; record: DesignDocumentRecord };
    };

/**
 * What "Nhân bản sang quy cách khác" needs about a design (spec 2026-11-12 §7): the other variants of its product a
 * design may start on (the BE lists only those), each one's print configuration to re-fit to, and the design's own
 * template and document. The design's own variant may have left the storefront: it is re-fitted from its own template,
 * so it can still be copied (12 §4.7). Read while the dialog is open.
 */
export function useCloneTargets(
  design: Design,
  variantsOf: ProductVariantsLoader | undefined,
): CloneTargets {
  const productId = design.product.id ?? null;
  const variants = useQuery({
    queryKey: designKeys.cloneVariants(productId ?? ""),
    queryFn: ({ signal }) => variantsOf!(productId!, signal),
    enabled: variantsOf !== undefined && productId !== null,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
  const others = (variants.data ?? []).filter((entry) => entry.sku !== design.variant.sku);
  // shortcut: one customization read per other variant (a product has a handful); read only the chosen one if it grows.
  const configs = usePrintConfigs(others.map((entry) => entry.slug));
  const own = useDesignPrintConfig(design);
  const record = useDesignDocument(design.id, true);

  // A product that is gone has no variants to copy to.
  if (variantsOf === undefined || productId === null) return { status: "unavailable" };
  const failing = [variants, ...configs, own, record].filter((query) => query.isError);
  if (failing.length > 0) {
    return {
      status: "error",
      error: failing[0]!.error,
      retry: () => failing.forEach((query) => void query.refetch()),
      retrying: failing.some((query) => query.isFetching),
    };
  }
  if (variants.isPending || own.isPending || record.isPending || configs.some((q) => q.isPending)) {
    return { status: "loading" };
  }
  // A variant without a usable print configuration cannot be picked, so it is not offered.
  const targets = others.flatMap(({ sku, name }, i) => {
    const config = configs[i]!.data;
    return config && isPrintConfigUsable(config) ? [{ sku, name, config }] : [];
  });
  // The design's own template cannot be read: nothing to re-fit from.
  if (!own.data) return { status: "unavailable" };
  return { status: "ready", targets, source: { config: own.data, record: record.data! } };
}
