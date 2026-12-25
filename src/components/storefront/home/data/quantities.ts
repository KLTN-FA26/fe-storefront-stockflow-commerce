/** The quantities a price is asked for, in pieces: those the market publishes one at. */
export const QUANTITIES = [1000, 5000, 10000] as const;
export type Quantity = (typeof QUANTITIES)[number];
