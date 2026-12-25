import { hills } from "../hills";

/** A part of the slip, in units of the drawing: scripts/cut-payment-slip.py cuts the paper to the same measure. */
const WIDE = 25.5;
const HIGH = 24;
/** The ink keeps off the holes, so they stand in a line of bare paper. */
const OFF_HOLES = 0.42;
/** The line under the head, over the whole slip: the three parts are one paper. */
const RULE = 3.1;

/** From the slope of the cup's hills up to their crest at the far end: nearer the valley their lines come too thin. */
const print = hills({ turnAt: (x) => -1.9 + (1.9 * x) / (3 * WIDE), rise: 9.2, foot: 19.2 });

/**
 * The visitor's print along the foot of the slip: the hills of their cup, drawn once over all three parts, so that a
 * part torn off takes its piece of them along.
 */
export function SlipPrint({ part }: { part: 0 | 1 | 2 }) {
  const from = part * WIDE + (part > 0 ? OFF_HOLES : 0);
  const to = (part + 1) * WIDE - (part < 2 ? OFF_HOLES : 0);
  return (
    <svg
      aria-hidden="true"
      viewBox={`${part * WIDE} 0 ${WIDE} ${HIGH}`}
      className="absolute inset-0 size-full"
    >
      <path fill="var(--tried-ink)" d={print.ink(from, to, HIGH)} />
      <path fill="var(--tried-second)" d={print.second(from, to)} />
      <path
        stroke="var(--stock-ink)"
        strokeWidth="0.075"
        d={`M${part ? from : 1.9} ${RULE}H${part < 2 ? to : 3 * WIDE - 1.5}`}
      />
    </svg>
  );
}
