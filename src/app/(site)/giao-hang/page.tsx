import { DeliveryPage } from "@/components/storefront/content";
import { DELIVERY } from "@/content/pages/delivery";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/giao-hang", DELIVERY);

export default function DeliveryRoutePage() {
  return <DeliveryPage />;
}
