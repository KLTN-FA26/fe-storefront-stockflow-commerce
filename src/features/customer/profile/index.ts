export { getCustomerProfile, updateCustomerProfile } from "./api";
export {
  customerProfileFormSchema,
  customerProfileSchema,
  customerProfileUpdateSchema,
} from "./schemas";
export { customerProfileKeys, useCustomerProfile } from "./queries";
export { useUpdateCustomerProfile } from "./mutations";
export { ContactDetails } from "./components/contact-details";
export type { CustomerProfile, CustomerProfileFormValues, CustomerProfileUpdate } from "./types";
