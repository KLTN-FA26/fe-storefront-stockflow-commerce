import { SellerContacts, SellerDetails } from "@/features/site-info";
import { ContactPage } from "@/components/storefront/content";
import { pageMetadata } from "@/content/metadata";
import { CONTACT } from "@/content/pages/contact";

export const metadata = pageMetadata("/lien-he", CONTACT);

export default function ContactRoutePage() {
  return <ContactPage channels={<SellerContacts />} company={<SellerDetails />} />;
}
