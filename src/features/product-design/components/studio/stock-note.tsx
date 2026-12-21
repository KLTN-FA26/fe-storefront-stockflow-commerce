"use client";

import { useStudio } from "./studio-context";

/**
 * The material's note for the customer (the BE's print materials, product owner 2026-12-20), e.g. that colours read
 * darker on brown kraft: said in words beside the colour disclaimer, as the large print shops do, instead of tinting
 * the preview. Nothing when the material has none.
 */
export function StockNote({ className }: { className?: string }) {
  const note = useStudio().template.stock?.customerNote;
  if (!note) return null;
  return <span className={className}>{note}</span>;
}
