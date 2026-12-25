import { cn } from "@/lib/cn";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";

import type { Good } from "../goods";

const pane = "min-h-0 min-w-0 flex-1 rounded-[var(--r-sm)]";

/**
 * The goods of a deal, each in a window of its own on the ground of its kind: two goods on like grounds never run
 * together. How many more there are, the name beside them says. Not read yet, they are one empty window.
 */
export function GoodsWindows({
  goods,
  most = 3,
  sizes,
  eager = false,
  className,
}: {
  goods: readonly Good[];
  most?: number;
  sizes: string;
  eager?: boolean;
  /** The size of the whole, and which way the windows stand (`flex-col`). */
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={cn("flex gap-1.5", className)}>
      {goods.length === 0 ? (
        <span className={cn("bg-bg-muted animate-pulse motion-reduce:animate-none", pane)} />
      ) : null}
      {goods.slice(0, most).map((good, index) => (
        <GoodsPicture
          key={index}
          {...good}
          sizes={sizes}
          tall={0.84}
          rise={0.07}
          eager={eager}
          className={pane}
        />
      ))}
    </span>
  );
}
