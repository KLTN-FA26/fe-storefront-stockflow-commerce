import type { z } from "zod";

import type {
  printFactsDtoSchema,
  printMethodDtoSchema,
  printProductTypeDtoSchema,
  sellerProfileDtoSchema,
} from "./schemas";

export type SellerProfile = z.infer<typeof sellerProfileDtoSchema>;
export type PrintFacts = z.infer<typeof printFactsDtoSchema>;
export type PrintMethod = z.infer<typeof printMethodDtoSchema>;
export type PrintProductType = z.infer<typeof printProductTypeDtoSchema>;
