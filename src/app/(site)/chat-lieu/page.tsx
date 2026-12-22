import { ProductTypes } from "@/features/site-info";
import { MaterialsPage } from "@/components/storefront/content";
import { MATERIALS } from "@/content/pages/materials";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/chat-lieu", MATERIALS);

export default function MaterialsRoutePage() {
  return <MaterialsPage goods={<ProductTypes />} />;
}
