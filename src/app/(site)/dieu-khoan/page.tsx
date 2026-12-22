import { SellerSection } from "@/features/site-info";
import { ReadingPage } from "@/components/storefront/content";
import { TERMS } from "@/content/pages/terms";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/dieu-khoan", TERMS);

export default function TermsPage() {
  return (
    <ReadingPage
      content={TERMS}
      slots={{
        seller: (section) => <SellerSection {...section} />,
      }}
    />
  );
}
