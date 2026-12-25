import { JsonLd } from "@/components/storefront/json-ld";
import { PrivacyPage } from "@/components/storefront/content/privacy-page";
import { PRIVACY } from "@/content/pages/privacy";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/bao-mat", PRIVACY);

export default function PrivacyRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("privacy")} />
      <PrivacyPage />
    </>
  );
}
