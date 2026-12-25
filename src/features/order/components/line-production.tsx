import { ToneWord } from "@/components/storefront/tone-badge";
import { Progress } from "@/components/ui/progress";
import { formatNumber } from "@/lib/format/number";

import { PRODUCTION_STATE_LABEL, PRODUCTION_STATE_TONE } from "../labels";
import { LinePrintText } from "./line-print";

import type { OrderLine, ProductionState } from "../types";

const goodOf = ({ production, quantity }: OrderLine) =>
  Math.min(production?.goodQuantity ?? 0, quantity);

function Made({ line }: { line: OrderLine }) {
  const good = goodOf(line);
  if (good <= 0 || good >= line.quantity) return null;
  return (
    <Progress
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={line.quantity}
      aria-valuenow={good}
      aria-label={`Tiến độ sản xuất ${line.sku}`}
      value={Math.round((good / line.quantity) * 100)}
      className="h-1.5"
    />
  );
}

/** "400/1.000 cái đạt" while only some of them are counted, else how many there are to be. */
function amountText(line: OrderLine): string {
  const good = goodOf(line);
  return good > 0 && good < line.quantity
    ? `${formatNumber(good)}/${formatNumber(line.quantity)} cái đạt`
    : `${formatNumber(line.quantity)} cái`;
}

/** The one printed line of an order: how many of it and how it is printed. Its picture and its name are on the cover. */
export function LineAmount({
  line,
  state = null,
}: {
  line: OrderLine;
  /** Where its printing stands, unless something beside it shows that. */
  state?: ProductionState | null;
}) {
  return (
    <div className="w-full max-w-[24em] space-y-1">
      <p className="flex flex-wrap items-baseline gap-x-4">
        <span className="text-sub font-semibold tabular-nums">{amountText(line)}</span>
        {state ? (
          <ToneWord label={PRODUCTION_STATE_LABEL[state]} tone={PRODUCTION_STATE_TONE[state]} />
        ) : null}
      </p>
      <LinePrintText print={line.print} />
      <Made line={line} />
    </div>
  );
}

/** Where the printing of one line stands and how many pieces it is of, with a bar while only some of them are counted. */
export function LineProduction({
  line,
  state,
}: {
  line: OrderLine;
  state: ProductionState | null;
}) {
  return (
    <div className="mt-2 space-y-2">
      <p className="text-note flex flex-wrap items-baseline justify-between gap-x-6">
        {state ? (
          <ToneWord label={PRODUCTION_STATE_LABEL[state]} tone={PRODUCTION_STATE_TONE[state]} />
        ) : null}
        <span className="ml-auto tabular-nums">{amountText(line)}</span>
      </p>
      <Made line={line} />
    </div>
  );
}
