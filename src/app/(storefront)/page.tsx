import { Closing } from "@/components/storefront/home/closing";
import { cupWrapArea, loadPrintFacts } from "@/components/storefront/home/data/print-facts";
import { ImageJourney } from "@/components/storefront/home/journey/image-journey";
import { JOURNEY_OPENING_SCRIPT } from "@/components/storefront/home/journey/opening";
import { DocumentDesk } from "@/components/storefront/home/document-desk";
import { MethodTable } from "@/components/storefront/home/method-table";
import { PriceReference } from "@/components/storefront/home/price-reference";
import { ProductShowcase } from "@/components/storefront/home/product-showcase";
import { QuickFaq } from "@/components/storefront/home/quick-faq";
import { SectionEntrances } from "@/components/storefront/home/section-entrances";
import { ShopNameProvider } from "@/components/storefront/home/shop-name";
import { TermsLedger } from "@/components/storefront/home/terms-ledger";
import { WhoWeAre } from "@/components/storefront/home/who-we-are";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "In ly giấy, ly nhựa và túi kraft theo thiết kế",
  description:
    "In ly giấy, ly nhựa PET, PP và túi kraft theo thiết kế của doanh nghiệp. Bán theo thùng, ký hợp đồng, trả tiền theo đợt, giao nguyên xe.",
};

/**
 * The home page tells one story: a cup carrying the visitor's shop name goes from the design file to the truck (the
 * stage, sections 1 and 2); everything after annotates that journey - who does it, what is printed and how, the
 * papers, the terms, market prices, questions, and the one action. Static: no request needs a session.
 */
export default async function HomePage() {
  const printFacts = await loadPrintFacts();
  return (
    <ShopNameProvider>
      <ImageJourney
        methods={printFacts?.methods.map((method) => method.name) ?? []}
        flatArea={cupWrapArea(printFacts)}
      />
      <script dangerouslySetInnerHTML={{ __html: JOURNEY_OPENING_SCRIPT }} />
      <WhoWeAre />
      <ProductShowcase facts={printFacts} />
      <MethodTable facts={printFacts} />
      <DocumentDesk />
      <TermsLedger />
      <PriceReference />
      <QuickFaq facts={printFacts} />
      <Closing />
      <SectionEntrances />
    </ShopNameProvider>
  );
}
