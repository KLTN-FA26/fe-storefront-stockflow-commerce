import { withPrintFacts } from "@/components/storefront/content/faq/print-answers";
import { FaqPage } from "@/components/storefront/content/faq-page";
import { JsonLd } from "@/components/storefront/json-ld";
import { pageMetadata } from "@/content/metadata";
import { FAQ } from "@/content/pages/faq";
import { faqStructuredData } from "@/content/structured-data";
import { ServerFirst } from "@/features/site-info/components/server-first";
import { readPrintFacts } from "@/features/site-info/server";

import type { PrintFacts } from "@/features/site-info/types";

export const metadata = pageMetadata("/cau-hoi-thuong-gap", FAQ);

function Answered({ facts }: { facts: PrintFacts | null }) {
  const faq = withPrintFacts(FAQ, facts);
  return (
    <>
      <JsonLd data={faqStructuredData(faq)} />
      <FaqPage faq={faq} />
    </>
  );
}

/** Two answers carry figures of the back end; without it they say what holds in any case. */
export default function FaqRoutePage() {
  const without = <Answered facts={null} />;
  return (
    <ServerFirst
      read={readPrintFacts}
      draw={(facts) => <Answered facts={facts} />}
      live={without}
      loading={without}
    />
  );
}
