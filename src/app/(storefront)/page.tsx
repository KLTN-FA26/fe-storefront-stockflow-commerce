import { Closing } from "@/components/storefront/home/closing";
import { cupWrapArea, loadPrintFacts } from "@/components/storefront/home/data/print-facts";
import { ImageJourney } from "@/components/storefront/home/journey/image-journey";
import { OpeningScript } from "@/components/storefront/home/journey/opening-script";
import { LandingStops } from "@/components/storefront/home/landing-stops";
import { MethodTable } from "@/components/storefront/home/method-table";
import { PriceReference } from "@/components/storefront/home/price-reference";
import { ProductShowcase } from "@/components/storefront/home/product-showcase";
import { QuickFaq } from "@/components/storefront/home/quick-faq";
import { ShopNameProvider } from "@/components/storefront/home/shop-name";
import css from "@/components/storefront/home/story.module.css";
import { TermsLedger } from "@/components/storefront/home/terms-ledger";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "In ly giấy, ly nhựa và túi kraft theo thiết kế",
  description:
    "In ly giấy, ly nhựa PET, PP và túi kraft theo thiết kế của doanh nghiệp. Bán theo thùng, ký hợp đồng, trả tiền theo đợt, giao nguyên xe.",
};

/**
 * The home page tells one story: a cup carrying the visitor's shop name goes from the design file to the truck and
 * ends among the things that can be printed; everything after annotates that journey - how it is printed, the terms,
 * market prices, questions, and the one action. Static: no request needs a session.
 */
export default async function HomePage() {
  const printFacts = await loadPrintFacts();
  return (
    <ShopNameProvider>
      <ImageJourney flatArea={cupWrapArea(printFacts)}>
        <ProductShowcase facts={printFacts} />
      </ImageJourney>
      <OpeningScript />
      <div aria-hidden className={css.edge} />
      <div className={css.sheet}>
        <PriceReference />
        <MethodTable facts={printFacts} />
        <TermsLedger />
        <QuickFaq />
      </div>
      <Closing />
      <LandingStops />
    </ShopNameProvider>
  );
}
