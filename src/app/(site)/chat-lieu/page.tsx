import { JsonLd } from "@/components/storefront/json-ld";
import { MaterialsPage } from "@/components/storefront/content/materials-page";
import { MATERIALS } from "@/content/pages/materials";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/chat-lieu", MATERIALS);

export default function MaterialsRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("materials")} />
      <MaterialsPage />
    </>
  );
}
