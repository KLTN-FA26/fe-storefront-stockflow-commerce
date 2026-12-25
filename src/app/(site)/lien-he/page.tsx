import { SellerAddress, SellerContacts } from "@/features/site-info";
import { JsonLd } from "@/components/storefront/json-ld";
import { ContactPage } from "@/components/storefront/content/contact-page";
import { pageMetadata } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";
import { CONTACT } from "@/content/pages/contact";

export const metadata = pageMetadata("/lien-he", CONTACT);

export default function ContactRoutePage() {
  return (
    <>
      <JsonLd data={pageStructuredData("contact")} />
      <ContactPage phone={<SellerContacts />} address={<SellerAddress />} />
    </>
  );
}
