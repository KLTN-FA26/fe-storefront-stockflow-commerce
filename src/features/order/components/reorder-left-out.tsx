import { GoodsLine } from "@/components/storefront/desk/paper";
import { formatNumber } from "@/lib/format/number";

import type { ReorderItem } from "../reorder-items";

/** Goods of the old order that no request can carry: in few words, so they do not stand in the way of those that can. */
export function ReorderLeftOut({ goods }: { goods: readonly ReorderItem[] }) {
  return (
    <ul className="border-border-default divide-border-default divide-y border-t">
      {goods.map(({ key, name, kind, said, src, line, blocked }) => (
        <li key={key} className="py-4">
          <GoodsLine said={said} src={src} name={name} size="lg" className="items-center">
            {kind ? <p className="text-ink-secondary">{kind}</p> : null}
            <p className="text-ink-secondary tabular-nums">
              Trước đây đặt {formatNumber(line.cartons)} thùng
            </p>
            <p>{blocked}</p>
          </GoodsLine>
        </li>
      ))}
    </ul>
  );
}
