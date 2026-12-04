/**
 * The name a quote, contract or order line leads with (UX round 3, K8): the customer's design, else the
 * product with its variant; null when the BE sends neither, and the SKU code is then the only label. The
 * SKU code always stays a second, smaller line.
 */
export function goodsName(line: {
  designName?: string | null | undefined;
  productName?: string | null | undefined;
  variantName?: string | null | undefined;
}): string | null {
  const design = line.designName?.trim();
  if (design) return design;
  const product = line.productName?.trim();
  if (!product) return null;
  const variant = line.variantName?.trim();
  return variant ? `${product} (${variant})` : product;
}
