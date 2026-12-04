import { z } from "zod";
import { api } from "./client";
import { customerAddressDtoSchema } from "@/lib/domain/customer-address";
const addressesPath = (customerId: string) =>
  `/customers/${encodeURIComponent(customerId)}/addresses`;
const addressListSchema = z.array(customerAddressDtoSchema);

// Only the id is needed here. Other /me fields may be omitted by BE NON_NULL, so this schema
// deliberately ignores them instead of depending on the profile feature's strict schema.
const customerIdentitySchema = z.object({ customerId: z.string().min(1) });

/** GET /customers/me → customerId of the signed-in customer (UUID on the BE). */
export async function getMyCustomerId(signal?: AbortSignal): Promise<string> {
  const { data } = await api.get<unknown>("/customers/me", signal ? { signal } : {});
  return customerIdentitySchema.parse(data).customerId;
}

export async function listAddresses(
  customerId: string,
  signal?: AbortSignal,
): Promise<z.infer<typeof customerAddressDtoSchema>[]> {
  const { data } = await api.get<unknown>(addressesPath(customerId), signal ? { signal } : {});
  return addressListSchema.parse(data);
}
