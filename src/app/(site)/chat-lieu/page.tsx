import { ProductTypesSection } from "@/features/site-info";
import { ReadingPage } from "@/components/storefront/content";
import { MATERIALS } from "@/content/pages/materials";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/chat-lieu", MATERIALS);

export default function MaterialsPage() {
  return (
    <ReadingPage
      content={MATERIALS}
      slots={{
        materials: (section) => <ProductTypesSection {...section} />,
      }}
    />
  );
}
