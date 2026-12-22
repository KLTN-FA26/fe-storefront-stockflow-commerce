import { ProductTypeFacts } from "@/features/site-info";
import { ProductsPage } from "@/components/storefront/content";
import { PRODUCTS } from "@/content/pages/products";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/san-pham", PRODUCTS);

export default function ProductsRoutePage() {
  return <ProductsPage factsOf={(code) => <ProductTypeFacts code={code} />} />;
}
