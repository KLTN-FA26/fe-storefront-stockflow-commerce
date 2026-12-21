import { Closing } from "@/components/storefront/home/closing";
import { suppliedTruckModel } from "@/components/storefront/home/data/landing-models";
import { loadPrintTerms } from "@/components/storefront/home/data/print-facts";
import { DocumentDesk } from "@/components/storefront/home/document-desk";
import { MethodTable } from "@/components/storefront/home/method-table";
import { PriceReference } from "@/components/storefront/home/price-reference";
import { ProductShelf } from "@/components/storefront/home/product-shelf";
import { QuickFaq } from "@/components/storefront/home/quick-faq";
import { ShopNameProvider } from "@/components/storefront/home/shop-name";
import { StoryCopy } from "@/components/storefront/home/story-copy";
import { StoryStage } from "@/components/storefront/home/story-stage";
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
  const printTerms = await loadPrintTerms();
  return (
    <ShopNameProvider>
      <StoryStage truckModel={suppliedTruckModel()}>
        <StoryCopy />
      </StoryStage>
      {/* The legal entity comes from the seller-profile module (content branch); until it is wired, the brand alone. */}
      <WhoWeAre seller={null} />
      <ProductShelf />
      <MethodTable terms={printTerms} />
      <DocumentDesk />
      <TermsLedger />
      <PriceReference />
      <QuickFaq terms={printTerms} />
      <Closing />
    </ShopNameProvider>
  );
}
