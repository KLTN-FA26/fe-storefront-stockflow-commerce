import { loadPrintFacts } from "@/components/storefront/home/data/print-facts";
import { Ending } from "@/components/storefront/home/ending/ending";
import { ImageJourney } from "@/components/storefront/home/journey/image-journey";
import { OpeningScript } from "@/components/storefront/home/journey/opening-script";
import { LandingGlide } from "@/components/storefront/home/landing-glide";
import { ProductShowcase } from "@/components/storefront/home/product-showcase";
import { ShopNameProvider } from "@/components/storefront/home/shop-name";
import { JsonLd } from "@/components/storefront/json-ld";
import { pageMetadata } from "@/content/metadata";
import { siteStructuredData } from "@/content/structured-data";
import { readSellerProfile } from "@/features/site-info/server";

export const metadata = pageMetadata("/", {
  title: "In ly giấy, ly nhựa và túi kraft theo thiết kế",
  description:
    "Ly giấy, ly nhựa PET, PP và túi kraft in theo thiết kế riêng, cung cấp cho khách hàng doanh nghiệp. Đặt hàng theo thùng, có hợp đồng và hóa đơn GTGT.",
});

/**
 * The home page tells one story: a cup carrying the visitor's shop name goes from the design file to the truck and
 * ends among the things that can be printed. Then the camera goes into its ink, and the page ends as that print does:
 * the contract's terms in the ink, the hills, the visitor's name on the bare paper. Static: no request needs a session.
 */
export default async function HomePage() {
  const [printFacts, seller] = await Promise.all([loadPrintFacts(), readSellerProfile()]);
  return (
    <ShopNameProvider>
      <JsonLd data={siteStructuredData(seller)} />
      <ImageJourney>
        <ProductShowcase facts={printFacts} />
      </ImageJourney>
      <OpeningScript />
      <Ending />
      <LandingGlide />
    </ShopNameProvider>
  );
}
