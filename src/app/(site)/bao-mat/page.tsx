import { PrivacyPage } from "@/components/storefront/content";
import { PRIVACY } from "@/content/pages/privacy";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/bao-mat", PRIVACY);

export default function PrivacyRoutePage() {
  return <PrivacyPage />;
}
