import { ProcessPage } from "@/components/storefront/content";
import { pageMetadata } from "@/content/metadata";
import { ORDER_PROCESS } from "@/content/pages/order-process";

export const metadata = pageMetadata("/quy-trinh-dat-hang", ORDER_PROCESS);

export default function OrderProcessPage() {
  return <ProcessPage content={ORDER_PROCESS} />;
}
