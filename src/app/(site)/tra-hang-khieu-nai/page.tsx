import { ReadingPage } from "@/components/storefront/content";
import { RETURNS } from "@/content/pages/returns";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/tra-hang-khieu-nai", RETURNS);

export default function ReturnsPage() {
  return <ReadingPage content={RETURNS} />;
}
