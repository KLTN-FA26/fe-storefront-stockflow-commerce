import { SellerImprint } from "@/features/site-info";
import { JsonLd } from "@/components/storefront/json-ld";
import { AboutPage } from "@/components/storefront/content/about-page";
import { ABOUT } from "@/content/pages/about";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/gioi-thieu", ABOUT);

export default function AboutRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("about")} />
      <AboutPage imprint={<SellerImprint />} />
    </>
  );
}
