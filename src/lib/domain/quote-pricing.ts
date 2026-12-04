// How a quote line is priced (kltn-docs 14 BR-07, BR-08; BE QuoteLine): its MOQ and the tier its cartons
// fall in, to show which price break the proposal reached. The customer no longer chooses cartons (VC-16),
// so nothing here previews another quantity: the money shown is the BE's.

/** A price break: from `minQuantity` cartons up, `unitPrice` VND per piece. */
export interface PricingTier {
  minQuantity: number;
  unitPrice: number;
}

/** What pricing needs of a quote line (BE QuoteResponse.Line). */
export interface PricingLine {
  moq?: number | null | undefined;
  tiers: readonly PricingTier[];
}

const ascending = (tiers: readonly PricingTier[]) =>
  [...tiers].sort((a, b) => a.minQuantity - b.minQuantity);

/** The line's MOQ in cartons: where its lowest tier starts (BE QuoteLine.moq). */
export function moqOf(line: PricingLine): number | null {
  if (line.moq != null) return line.moq;
  return ascending(line.tiers)[0]?.minQuantity ?? null;
}

/**
 * The tier for `skuCartons` — the cartons of the line's SKU over every line, which is what picks it
 * (14 §4.1 step 4, BE Quote.accept): the break with the highest start not above it. Null below the
 * MOQ or when the line has no price.
 */
export function tierFor<T extends PricingTier>(tiers: readonly T[], skuCartons: number): T | null {
  let found: T | null = null;
  for (const tier of [...tiers].sort((a, b) => a.minQuantity - b.minQuantity))
    if (tier.minQuantity <= skuCartons) found = tier;
  return found;
}
