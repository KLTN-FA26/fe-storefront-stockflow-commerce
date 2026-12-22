import { SellerDetails } from "@/features/site-info";
import { AboutPage } from "@/components/storefront/content";
import { ABOUT } from "@/content/pages/about";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/gioi-thieu", ABOUT);

export default function AboutRoutePage() {
  return <AboutPage slots={{ seller: () => <SellerDetails /> }} />;
}
