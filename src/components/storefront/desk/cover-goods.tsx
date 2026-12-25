import { cn } from "@/lib/cn";

import { GoodsPicture } from "./goods-picture";

export interface Goods {
  said: readonly (string | null | undefined)[];
  src?: string | null | undefined;
}

/** As many different goods as can stand side by side in the half of a cover and still be large. */
const SHOWN = 3;

/**
 * The goods of an order on its cover, each in a window of its own on the ground of its kind. The cover's colour goes all
 * round every window, so two goods on like grounds never run together, nor the first of them into the words.
 */
export function CoverGoods({ goods }: { goods: readonly Goods[] }) {
  const shown = goods.slice(0, SHOWN);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "mb-5 flex h-44 gap-2 lg:absolute lg:inset-y-7 lg:right-[var(--page-x)] lg:mb-0 lg:h-auto lg:gap-3",
        shown.length === 1 ? "lg:w-[36%]" : "lg:w-[45%]",
      )}
    >
      {shown.map((one, index) => (
        <GoodsPicture
          key={index}
          {...one}
          eager
          sizes="(min-width: 64rem) 32vw, 100vw"
          tall={0.82}
          rise={0.08}
          className="h-full min-w-0 flex-1 rounded-[var(--r-md)]"
        />
      ))}
    </div>
  );
}
