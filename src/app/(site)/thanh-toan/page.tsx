import { PaymentPage } from "@/components/storefront/content";
import { PAYMENT } from "@/content/pages/payment";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/thanh-toan", PAYMENT);

export default function PaymentRoutePage() {
  return <PaymentPage />;
}
