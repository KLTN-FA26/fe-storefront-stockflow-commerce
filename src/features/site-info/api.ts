import { api } from "@/lib/api/client";

import { SITE_INFO_PATHS } from "./paths";
import { printFactsDtoSchema, sellerProfileDtoSchema } from "./schemas";

import type { PrintFacts, SellerProfile } from "./types";

// The browser's own reads: the product page, and the public pages where the server had nothing to draw from.

export async function getSellerProfile(): Promise<SellerProfile> {
  const { data } = await api.get<unknown>(SITE_INFO_PATHS.seller);
  return sellerProfileDtoSchema.parse(data);
}

export async function getPrintFacts(): Promise<PrintFacts> {
  const { data } = await api.get<unknown>(SITE_INFO_PATHS.printFacts);
  return printFactsDtoSchema.parse(data);
}
