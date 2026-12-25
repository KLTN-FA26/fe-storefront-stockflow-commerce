import { Seller } from "@/components/storefront/content/terms/seller";
import { TermsPage } from "@/components/storefront/content/terms-page";
import { JsonLd } from "@/components/storefront/json-ld";
import { pageMetadata } from "@/content/metadata";
import { TERMS } from "@/content/pages/terms";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/dieu-khoan", TERMS);

export default function TermsRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("terms")} />
      <TermsPage seller={<Seller />} />
    </>
  );
}
