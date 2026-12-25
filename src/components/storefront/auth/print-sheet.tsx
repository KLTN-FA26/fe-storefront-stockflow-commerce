import { HILLS, MASTER_EDGES } from "@/components/storefront/cup-print/artwork";
import { between, type Edge } from "@/components/storefront/cup-print/bands";

/**
 * The drawing's own units: 1000 of them are the height of the print, and this many are one `--u` of the page's column. So
 * the valley between two hills is where the title stands whatever the window's shape, and never a hill.
 */
const PER_U = 21;
/** One front of the cup. */
const FRONT = 1053;
/** As long as the ink of a very wide, low window. */
const WIDE = 2400;
/** Where the crest of the last front stands, from the right edge of the drawing. */
const CREST = WIDE - 150;
const CREST_TURN = 0.62;

const run = (at: (turn: number) => number): Edge =>
  Array.from({ length: WIDE / 10 + 1 }, (_, i) => {
    const x = i * 10;
    return [x, at(CREST_TURN + ((x - CREST) * 2 * Math.PI) / FRONT) * 1000] as const;
  });
const crest = run(MASTER_EDGES.crest);
const foot = run(MASTER_EDGES.foot);

const points = (edge: Edge) => edge.map(([x, y]) => `${x} ${y.toFixed(1)}`).join("L");
const bandPath = ([from, to]: readonly [number, number]) =>
  `M${points(between(crest, foot, from))}L${points([...between(crest, foot, to)].reverse())}Z`;

const PAPER = [bandPath(HILLS.light), `M${points(crest)}L${WIDE} 1001L0 1001Z`].join("");
const SECOND = HILLS.second.map(bandPath).join("");
const GROUND = HILLS.ground.map(bandPath).join("");

const drawing = {
  "aria-hidden": true,
  viewBox: `0 0 ${WIDE} 1000`,
  preserveAspectRatio: "none",
  // One pixel over the edge: between two of them the ink under it would show as a line down the sheet.
  className: "pointer-events-none absolute inset-y-0 -right-px h-full max-w-none",
  style: { width: `calc(var(--u) * ${(WIDE / PER_U).toFixed(3)})` },
} as const;

/**
 * The print of the visitor's cup laid flat, as tall as what it stands on: the hills in the picked inks and the bare
 * paper at their foot. A drawing, so it is sharp in every window; its right side is what is always seen. `--sheet` is
 * the paper it lies on. The first ink is on the sheet from the first frame, the second goes on in one pass, as the
 * colours of a print do.
 */
export function PrintSheet() {
  return (
    <>
      <svg {...drawing}>
        <path d={PAPER} fill="var(--sheet)" />
        <path d={GROUND} fill="var(--tried-ink)" />
      </svg>
      <div className="m-ink-across absolute inset-0 [--m-pass:1100ms] [--m-wait:150ms]">
        <svg {...drawing}>
          <path d={SECOND} fill="var(--tried-second)" />
        </svg>
      </div>
    </>
  );
}
