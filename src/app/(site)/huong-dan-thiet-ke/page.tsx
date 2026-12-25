import { JsonLd } from "@/components/storefront/json-ld";
import { DesignGuidePage } from "@/components/storefront/content/design-guide-page";
import { DESIGN_GUIDE } from "@/content/pages/design-guide";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/huong-dan-thiet-ke", DESIGN_GUIDE);

export default function DesignGuideRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("designGuide")} />
      <DesignGuidePage />
    </>
  );
}
