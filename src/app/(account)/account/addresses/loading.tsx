import { CompanyFrame } from "@/components/storefront/desk/company-frame";
import { AddressListSkeleton } from "@/features/customer/address/components/address-book-states";

export default function AddressesLoading() {
  return (
    <CompanyFrame title="Sổ địa chỉ">
      <AddressListSkeleton />
    </CompanyFrame>
  );
}
