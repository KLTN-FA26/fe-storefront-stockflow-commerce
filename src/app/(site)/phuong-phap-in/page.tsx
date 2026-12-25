import { PrintComparison, PrintMatrix } from "@/features/site-info/components/print-sections";
import { JsonLd } from "@/components/storefront/json-ld";
import { PrintMethodsPage } from "@/components/storefront/content/print-page";
import { PRINT_METHODS } from "@/content/pages/print-methods";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/phuong-phap-in", PRINT_METHODS);

export default function PrintMethodsRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("printMethods")} />
      <PrintMethodsPage comparison={<PrintComparison />} matrix={<PrintMatrix />} />
    </>
  );
}
