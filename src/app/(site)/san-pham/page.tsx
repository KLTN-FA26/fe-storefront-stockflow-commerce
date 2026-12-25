import { ProductTypeFacts } from "@/features/site-info/components/product-facts";
import { JsonLd } from "@/components/storefront/json-ld";
import { ProductsPage } from "@/components/storefront/content/products-page";
import { productAnchor, PRODUCTS } from "@/content/pages/products";
import { pageMetadata, SITE_URL } from "@/content/metadata";
import { pageStructuredData } from "@/content/structured-data";

export const metadata = pageMetadata("/san-pham", PRODUCTS);

/** The six products, each at its own place on the page. No offer: a price is quoted, not published. */
const list = {
  "@type": "ItemList",
  itemListElement: PRODUCTS.items.map(({ code, name }, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name,
    url: `${SITE_URL}/san-pham#${productAnchor(code)}`,
    image: `${SITE_URL}/print/product-${productAnchor(code)}.webp`,
  })),
};

export default function ProductsRoutePage() {
  return (
    <>
      <JsonLd data={{ ...pageStructuredData("products"), mainEntity: list }} />
      <ProductsPage factsOf={(codes) => <ProductTypeFacts codes={codes} />} />
    </>
  );
}
