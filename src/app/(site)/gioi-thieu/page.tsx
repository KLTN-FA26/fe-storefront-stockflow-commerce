import { SellerSection } from "@/features/site-info";
import { ReadingPage } from "@/components/storefront/content";
import { ABOUT } from "@/content/pages/about";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/gioi-thieu", ABOUT);

export default function AboutPage() {
  return (
    <ReadingPage
      content={ABOUT}
      slots={{
        seller: (section) => <SellerSection {...section} />,
      }}
    />
  );
}
