import { SellerPhone } from "@/features/site-info";
import { JsonLd } from "@/components/storefront/json-ld";
import { ReturnsPage } from "@/components/storefront/content/returns-page";
import { RETURNS } from "@/content/pages/returns";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/tra-hang-khieu-nai", RETURNS);

export default function ReturnsRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("returns")} />
      <ReturnsPage phone={<SellerPhone />} />
    </>
  );
}
