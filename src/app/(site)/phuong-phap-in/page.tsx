import { PrintComparison, PrintMatrix } from "@/features/site-info";
import { PrintMethodsPage } from "@/components/storefront/content";
import { PRINT_METHODS } from "@/content/pages/print-methods";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/phuong-phap-in", PRINT_METHODS);

export default function PrintMethodsRoutePage() {
  return <PrintMethodsPage comparison={<PrintComparison />} matrix={<PrintMatrix />} />;
}
