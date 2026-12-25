import { useId } from "react";

import type { Hex, LibraryDrawing } from "../../engine";

/** What a thumbnail lies on when the design has no plain ground: a light grey, so a white motif shows too (print data). */
export const THUMB_PAPER: Hex = "#E5E7EB";
/** Tiles of a background shown each way, and the ones around whose motifs reach in. */
const SHOWN = 2;
const AROUND = Array.from({ length: SHOWN + 2 }, (_, i) => i - 1);

/**
 * A library drawing in the colours it would take on the design, as outlines; with `tile` as a background, repeated edge
 * to edge the way it prints. Decorative: the control around it carries the name.
 */
export function ArtworkThumb({
  item,
  colors,
  ground,
  tile = false,
}: {
  item: Pick<LibraryDrawing, "width" | "height" | "shapes">;
  colors: readonly Hex[];
  ground?: Hex | undefined;
  tile?: boolean;
}) {
  const id = useId();
  const { width, height, shapes } = item;
  const paths = shapes.map(({ slot, rule, d }, i) => (
    <path key={i} d={d} fill={colors[slot]} fillRule={rule} />
  ));
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox={tile ? `0 0 ${width * SHOWN} ${height * SHOWN}` : `0 0 ${width} ${height}`}
      preserveAspectRatio={tile ? "xMidYMid slice" : "xMidYMid meet"}
      style={{ backgroundColor: ground ?? THUMB_PAPER }}
      className={tile ? "size-full" : "size-full p-2"}
    >
      {tile ? (
        <>
          <defs>
            <g id={id}>{paths}</g>
          </defs>
          {AROUND.flatMap((row) =>
            AROUND.map((column) => (
              <use key={`${row}:${column}`} href={`#${id}`} x={column * width} y={row * height} />
            )),
          )}
        </>
      ) : (
        paths
      )}
    </svg>
  );
}
