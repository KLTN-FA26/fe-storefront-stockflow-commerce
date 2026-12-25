import { ABOUT } from "@/content/pages/about";
import { cn } from "@/lib/cn";

import { MM, NAME, PIECE, PRINT, SHEET } from "./nest";
import { PieceLight, PieceNames } from "./piece-names";
import css from "./press.module.css";

const drawing = {
  "aria-hidden": true,
  viewBox: `0 0 ${Math.round(SHEET.wide)} ${Math.round(SHEET.high)}`,
  className: "absolute top-0 left-0 h-auto max-w-none",
  // `--piece` is how tall one piece stands: a larger window shows more of them.
  style: { width: `calc(var(--piece) * ${(Math.round(SHEET.wide) / PIECE.high).toFixed(4)})` },
} as const;

const onEveryPiece = (id: string) =>
  SHEET.places.map((place) => <use key={place} href={`#${id}`} transform={place} />);

/** A register mark is printed by every ink; where they lie on one another the inks are in register. */
function RegisterMarks({ stroke, opacity }: { stroke: string; opacity?: number }) {
  return (
    <g fill="none" stroke={stroke} strokeWidth="2.4" strokeOpacity={opacity}>
      {SHEET.marks.map(([x, y]) => (
        <path
          key={`${x} ${y}`}
          transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
          d="M-34 0H34M0 -34V34M-18 0A18 18 0 0 1 18 0A18 18 0 0 1 -18 0"
        />
      ))}
    </g>
  );
}

/** The trapped edge of a sun: the ground is left open a little smaller than what is printed into it. */
const TRAP = 0.3 * MM;
const suns = (radius: number, fill: string) =>
  PRINT.suns.map(([x, y]) => <circle key={x} cx={x} cy={y} r={radius} fill={fill} />);

/**
 * The page is a sheet of paper cups just printed and not cut yet, so large that it runs out of the window to the right
 * and below. The first ink is on it from the first frame, the second goes over it once.
 */
export function PressSheet({ className }: { className?: string }) {
  const paper = "var(--stock-paper)";
  const [first, second] = ["var(--tried-ink)", "var(--tried-second)"];
  return (
    <div role="img" aria-label={ABOUT.sheet.alt} className={cn("overflow-clip", className)}>
      <svg {...drawing}>
        <defs>
          <path id="piece-cut" d={PRINT.cut} />
        </defs>
        <g fill="none" stroke="var(--stock-ink)" strokeOpacity="0.28" strokeWidth="2">
          {onEveryPiece("piece-cut")}
        </g>
      </svg>
      <div className={cn(css.ink, css.first)}>
        <svg {...drawing}>
          <defs>
            <g id="piece-first">
              {PRINT.first.map((d) => (
                <path key={d} d={d} fill={first} />
              ))}
              <PieceLight
                star={<path d={PRINT.stars} fill={paper} />}
                sun={<>{suns(9.5 * MM - TRAP, paper)}</>}
              />
            </g>
          </defs>
          {onEveryPiece("piece-first")}
          <g fill={first}>
            <PieceNames {...NAME} mm={MM}>
              {onEveryPiece("piece-name")}
            </PieceNames>
          </g>
          <RegisterMarks stroke={first} />
        </svg>
      </div>
      <div className={cn(css.ink, css.second, "m-ink-across [--m-pass:1200ms] [--m-wait:250ms]")}>
        <svg {...drawing}>
          <defs>
            <g id="piece-second" fill={second}>
              {PRINT.second.map((d) => (
                <path key={d} d={d} />
              ))}
              <PieceLight sun={<>{suns(9.5 * MM, second)}</>} />
            </g>
          </defs>
          {onEveryPiece("piece-second")}
          <RegisterMarks stroke={second} opacity={0.65} />
        </svg>
      </div>
    </div>
  );
}
