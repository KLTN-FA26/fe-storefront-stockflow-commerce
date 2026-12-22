import { ReadingPage, TemplateFigure } from "@/components/storefront/content";
import { DESIGN_GUIDE } from "@/content/pages/design-guide";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/huong-dan-thiet-ke", DESIGN_GUIDE);

export default function DesignGuidePage() {
  return <ReadingPage content={DESIGN_GUIDE} slots={{ template: () => <TemplateFigure /> }} />;
}
