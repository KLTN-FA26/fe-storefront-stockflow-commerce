import { ReadingPage } from "@/components/storefront/content";
import { PRODUCTS } from "@/content/pages/products";
import { pageMetadata } from "@/content/metadata";

export const metadata = pageMetadata("/san-pham", PRODUCTS);

export default function ProductsPage() {
  return <ReadingPage content={PRODUCTS} />;
}
