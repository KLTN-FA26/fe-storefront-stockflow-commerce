import {
  PrintMethodsSection,
  PrintMinimumsSection,
  PrintOptionsSection,
} from "@/features/site-info";
import { ReadingPage } from "@/components/storefront/content";
import { PRINT_METHODS } from "@/content/pages/print-methods";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/phuong-phap-in", PRINT_METHODS);

export default function PrintMethodsPage() {
  return (
    <ReadingPage
      content={PRINT_METHODS}
      slots={{
        methods: (section) => <PrintMethodsSection {...section} />,
        minimums: (section) => <PrintMinimumsSection {...section} />,
        options: (section) => <PrintOptionsSection {...section} />,
      }}
    />
  );
}
