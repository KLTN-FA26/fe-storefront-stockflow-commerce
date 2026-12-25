import { cn } from "@/lib/cn";

import { ProductCard, type ProductCardProps } from "./product-card";

export interface ProductGridItem extends ProductCardProps {
  id: string;
}

const GRID = "grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-12 lg:gap-x-6 lg:gap-y-12";

/** Each number of cards in a row, and the columns of twelve one of them takes. */
const SPAN: Readonly<Record<number, string>> = {
  1: "col-span-2 lg:col-span-12",
  2: "lg:col-span-6",
  3: "lg:col-span-4",
  4: "lg:col-span-3",
};

/** Rows of three, and of four where three would leave a card alone: no row ends in a hole. */
export function rowsOf(count: number): number[] {
  if (count <= 4) return count > 0 ? [count] : [];
  if (count === 5) return [3, 2];
  const fours = count % 3;
  return [
    ...Array.from({ length: fours }, () => 4),
    ...Array.from({ length: (count - 4 * fours) / 3 }, () => 3),
  ];
}

/** The span of every card, in their order. */
const spansOf = (count: number) =>
  rowsOf(count).flatMap((inRow) => Array.from({ length: inRow }, () => SPAN[inRow]));

export function ProductGrid({
  products,
  label,
}: {
  products: readonly ProductGridItem[];
  label: string;
}) {
  const spans = spansOf(products.length);
  return (
    <ul aria-label={label} className={GRID}>
      {products.map(({ id, ...card }, index) => (
        <li key={id} className={spans[index]}>
          <ProductCard {...card} wide={products.length === 1} />
        </li>
      ))}
    </ul>
  );
}

/** Where the cards will stand, while they are read. */
export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Đang tải sản phẩm"
      className={cn(GRID, "animate-pulse motion-reduce:animate-none")}
    >
      {spansOf(count).map((span, index) => (
        <div key={index} aria-hidden="true" className={span}>
          <div className="bg-bg-muted h-56 rounded-[var(--r-md)] lg:h-72 2xl:h-88" />
          <div className="bg-bg-muted mt-4 h-7 w-3/5 rounded-[var(--r-sm)]" />
          <div className="bg-bg-muted mt-3 h-6 w-28 rounded-[var(--r-sm)]" />
        </div>
      ))}
    </div>
  );
}
