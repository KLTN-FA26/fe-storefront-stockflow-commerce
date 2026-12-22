import { ReadingPage } from "@/components/storefront/content";
import { CANCELLATION } from "@/content/pages/cancellation";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/huy-don", CANCELLATION);

export default function CancellationPage() {
  return <ReadingPage content={CANCELLATION} />;
}
