import type { z } from "zod";

import type {
  addressFormSchema,
  addressPlaceDtoSchema,
  addressSuggestionDtoSchema,
  geoPointSchema,
  addressTypeSchema,
  customerAddressDtoSchema,
  saveAddressRequestSchema,
} from "./schemas";

export type AddressType = z.infer<typeof addressTypeSchema>;
export type CustomerAddressDto = z.infer<typeof customerAddressDtoSchema>;
export type SaveAddressRequest = z.infer<typeof saveAddressRequestSchema>;
export type AddressFormInput = z.input<typeof addressFormSchema>;
export type AddressFormValues = z.output<typeof addressFormSchema>;
export type AddressSuggestion = z.infer<typeof addressSuggestionDtoSchema>;
export type AddressPlace = z.infer<typeof addressPlaceDtoSchema>;
export type GeoPoint = z.infer<typeof geoPointSchema>;
