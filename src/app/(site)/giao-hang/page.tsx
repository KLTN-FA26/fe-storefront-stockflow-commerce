import { JsonLd } from "@/components/storefront/json-ld";
import { DeliveryPage } from "@/components/storefront/content/delivery-page";
import { DELIVERY } from "@/content/pages/delivery";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/giao-hang", DELIVERY);

export default function DeliveryRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("delivery")} />
      <DeliveryPage />
    </>
  );
}
