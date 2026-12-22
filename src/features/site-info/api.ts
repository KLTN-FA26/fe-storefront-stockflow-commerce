import { api } from "@/lib/api/client";

import { printFactsDtoSchema, sellerProfileDtoSchema } from "./schemas";

import type { PrintFacts, SellerProfile } from "./types";

/**
 * The two anonymous reads of the public pages (HOP-DONG-API-B §B7: GET, permitAll, 60 a minute per IP). They are
 * listed as anonymous in `lib/api/client.ts`, so a stale token never turns them into a 401.
 */
export const SITE_INFO_PATHS = {
  seller: "/public/seller",
  printFacts: "/public/print-facts",
} as const;

export async function getSellerProfile(): Promise<SellerProfile> {
  const { data } = await api.get<unknown>(SITE_INFO_PATHS.seller);
  return sellerProfileDtoSchema.parse(data);
}

export async function getPrintFacts(): Promise<PrintFacts> {
  const { data } = await api.get<unknown>(SITE_INFO_PATHS.printFacts);
  return printFactsDtoSchema.parse(data);
}
