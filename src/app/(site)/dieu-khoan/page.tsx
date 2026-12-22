import { SellerDetails } from "@/features/site-info";
import { TermsPage } from "@/components/storefront/content";
import { TERMS } from "@/content/pages/terms";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/dieu-khoan", TERMS);

export default function TermsRoutePage() {
  return <TermsPage slots={{ seller: () => <SellerDetails /> }} />;
}
