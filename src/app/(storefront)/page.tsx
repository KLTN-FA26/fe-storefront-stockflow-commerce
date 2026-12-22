import { Closing } from "@/components/storefront/home/closing";
import { cupWrapArea, loadPrintFacts } from "@/components/storefront/home/data/print-facts";
import { FooterSign } from "@/components/storefront/home/footer-sign";
import { ImageJourney } from "@/components/storefront/home/journey/image-journey";
import { OpeningScript } from "@/components/storefront/home/journey/opening-script";
import { LandingGlide } from "@/components/storefront/home/landing-glide";
import { MethodTable } from "@/components/storefront/home/method-table";
import { PriceReference } from "@/components/storefront/home/price-reference";
import { ProductShowcase } from "@/components/storefront/home/product-showcase";
import { QuickFaq } from "@/components/storefront/home/quick-faq";
import { ShopNameProvider } from "@/components/storefront/home/shop-name";
import { TermsLedger } from "@/components/storefront/home/terms-ledger";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "In ly giấy, ly nhựa và túi kraft theo thiết kế",
  description:
    "Ly giấy, ly nhựa PET, PP và túi kraft in theo thiết kế riêng, cung cấp cho khách hàng doanh nghiệp. Đặt hàng theo thùng, có hợp đồng và hóa đơn GTGT.",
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
      <PriceReference />
      <MethodTable facts={printFacts} />
      <TermsLedger />
      <QuickFaq />
      <Closing />
      <FooterSign />
      <LandingGlide />
    </ShopNameProvider>
  );
}
