import { FaqPage } from "@/components/storefront/content";
import { pageMetadata } from "@/content/metadata";
import { faqStructuredData } from "@/content/structured-data";
import { FAQ } from "@/content/pages/faq";

export const metadata = pageMetadata("/cau-hoi-thuong-gap", FAQ);

export default function FaqRoutePage() {
  return (
    <>
      <script
        type="application/ld+json"
        // The FAQ as schema.org data, built from the same content the page shows (no user input in it).
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqStructuredData(FAQ)).replace(/</g, "\\u003c"),
        }}
      />
      <FaqPage content={FAQ} />
    </>
  );
}
