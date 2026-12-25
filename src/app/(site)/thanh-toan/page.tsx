import { JsonLd } from "@/components/storefront/json-ld";
import { PaymentPage } from "@/components/storefront/content/payment-page";
import { PAYMENT } from "@/content/pages/payment";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/thanh-toan", PAYMENT);

export default function PaymentRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("payment")} />
      <PaymentPage />
    </>
  );
}
