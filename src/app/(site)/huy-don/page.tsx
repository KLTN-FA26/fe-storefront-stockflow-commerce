import { JsonLd } from "@/components/storefront/json-ld";
import { CancellationPage } from "@/components/storefront/content/cancellation-page";
import { CANCELLATION } from "@/content/pages/cancellation";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/huy-don", CANCELLATION);

export default function CancellationRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("cancellation")} />
      <CancellationPage />
    </>
  );
}
