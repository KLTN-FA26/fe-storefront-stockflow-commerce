import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { cn } from "@/lib/cn";

export interface SlipGoods {
  key: string;
  said: readonly (string | null | undefined)[];
  src: string | null | undefined;
  name: string;
  amount: string;
}

/** The goods on a slip that is being written: small, in the order they stand on the page. */
export function SlipGoodsList({
  goods,
  className,
}: {
  goods: readonly SlipGoods[];
  className?: string;
}) {
  return (
    <ul className={cn("divide-border-default border-border-default divide-y border-t", className)}>
      {goods.map(({ key, said, src, name, amount }) => (
        <li key={key} className="text-note flex items-center gap-4 py-3">
          <GoodsPicture
            said={said}
            src={src}
            sizes="64px"
            className="size-16 shrink-0 rounded-[var(--r-sm)]"
          />
          <div className="min-w-0 flex-1 tabular-nums">
            <p className="line-clamp-2 font-semibold">{name}</p>
            <p className="text-ink-secondary">{amount}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
