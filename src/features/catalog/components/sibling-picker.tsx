import Link from "next/link";

import { ProductPane } from "@/components/storefront/product-card";
import { STORE_ROUTES } from "@/constants";
import { goodsSize } from "@/lib/catalog/goods-words";

import type { SiblingAxis } from "../siblings";

/**
 * The other variants of the product, each a small picture of itself: a pick opens its page. The pictures carry the
 * colour and the size, the words under them say the same.
 */
export function SiblingPicker({ axis, productName }: { axis: SiblingAxis; productName: string }) {
  return (
    <nav aria-label={axis.name}>
      <p aria-hidden="true" className="text-note text-ink-secondary">
        {axis.name}
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-4">
        {axis.choices.map(({ label, sibling, current }) => (
          <li key={label}>
            <Link
              href={STORE_ROUTES.catalog.detail(sibling.slug)}
              aria-current={current ? "page" : undefined}
              scroll={false}
              className="group block w-24 rounded-[var(--r-sm)] text-center"
            >
              <ProductPane
                said={[sibling.sku, productName, sibling.name]}
                size={goodsSize(`${productName} ${sibling.name ?? ""}`, sibling.sku)}
                sizes="9rem"
                className="outline-ink-primary h-24 rounded-[var(--r-sm)] outline-offset-2 group-hover:outline-1 group-aria-[current=page]:outline-2"
              />
              <span className="text-note mt-2 block font-medium group-aria-[current=page]:font-semibold">
                {label}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
