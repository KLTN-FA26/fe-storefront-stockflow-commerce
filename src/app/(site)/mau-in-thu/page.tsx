import { JsonLd } from "@/components/storefront/json-ld";
import { PrintSamplesPage } from "@/components/storefront/content/samples-page";
import { PRINT_SAMPLES } from "@/content/pages/print-samples";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/mau-in-thu", PRINT_SAMPLES);

export default function PrintSamplesRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("printSamples")} />
      <PrintSamplesPage />
    </>
  );
}
