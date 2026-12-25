import { JsonLd } from "@/components/storefront/json-ld";
import { ProcessPage } from "@/components/storefront/content/process-page";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";
import { ORDER_PROCESS } from "@/content/pages/order-process";

export const metadata = pageMetadata("/quy-trinh-dat-hang", ORDER_PROCESS);

export default function OrderProcessPage() {
  return (
    <>
      <JsonLd data={pageStructuredData("orderProcess")} />
      <ProcessPage />
    </>
  );
}
