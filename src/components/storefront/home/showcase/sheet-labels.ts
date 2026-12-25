import { areasOf, placeOn, type Sheet } from "../showcase-sheet";

/** How far down the sheet's lower edge is at `x`, both from its middle. */
function edgeUnder(sheet: Sheet, x: number): number {
  if (sheet.bend * sheet.long < 1e-4) return sheet.high / 2;
  const radius = 1 / sheet.bend;
  const inner = radius - sheet.high / 2;
  const [end, foot] = placeOn(sheet, 1 + sheet.flap, 1);
  return Math.abs(x) >= end ? foot : radius - Math.sqrt(inner * inner - x * x);
}

const middle = ([from, to]: readonly [number, number]) => (from + to) / 2;
const move = (label: HTMLElement | null | undefined, x: number, y: number) => {
  if (label) label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
};
const wordIn = (label: HTMLElement | null | undefined) => {
  const word = label?.firstElementChild;
  return word instanceof HTMLElement ? word : null;
};

/**
 * Puts the names at the sheet whose middle is at (x, y): under its first area, under its second, and at the foot of the
 * seam. Each of `labels` is a box without a width that holds one word, or none.
 */
export function placeLabels(
  labels: readonly (HTMLElement | null)[],
  sheet: Sheet,
  cup: boolean,
  { x, y }: { x: number; y: number },
) {
  const areas = areasOf(sheet);
  // One name goes under the middle of all that is printed, two each under its own.
  const two = Boolean(wordIn(labels[1]));
  const last = areas.at(-1)!;
  const places = cup
    ? [two ? middle(areas[0]!) : middle([areas[0]![0], last[1]]), middle(last)]
    : [sheet.front, sheet.front + 0.5];
  // Clear of the sheet's edge along the whole of each word, however the edge runs there, and both on one line.
  const names = places.map((u, index) => {
    const [across] = placeOn(sheet, u, 1);
    const half = (wordIn(labels[index])?.offsetWidth ?? 0) / 2;
    return {
      across,
      down: Math.max(edgeUnder(sheet, across - half), edgeUnder(sheet, across + half)),
    };
  });
  const down = Math.max(...names.slice(0, two ? 2 : 1).map((each) => each.down));
  names.forEach(({ across }, index) => move(labels[index], x + across, y + down));

  const seam = wordIn(labels[2]);
  if (!seam) return;
  // Under the seam's own foot, ending with the sheet.
  const [foot, low] = placeOn(sheet, sheet.flap ? 1 : (last[1] + 1) / 2, 1);
  const [end, under] = placeOn(sheet, 1 + sheet.flap, 1);
  const at = Math.min(foot, Math.max(end, foot) + seam.offsetWidth / 4);
  move(labels[2], x + at, y + Math.max(low, under));
}
