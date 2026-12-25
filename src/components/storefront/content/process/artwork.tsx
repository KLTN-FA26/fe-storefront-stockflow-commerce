import { MM as WALL_MM, NAME, PIECE, PRINT as WALL } from "../about/nest";
import { PieceLight, PieceNames } from "../about/piece-names";
import { FRONT, PRINT, starPath } from "../materials/print-paths";
import { PrintedName } from "./printed-name";

/** What the file shows of the print: one front, from under its upper edge to the foot of the wall. */
const FILE = { left: 135, top: 38, wide: 730, high: 912 } as const;
const MM = FRONT / 117.81;
/** Where a star or a sun stands over the hills, as on the cup. */
const LIGHT = { x: 0.3812 * FRONT, star: 213.7, sun: 256.4 } as const;

/** The frame a design tool draws round what is picked, and its handles. */
const OFF = 26;
const HANDLE = 34;
const { left, top, wide, high } = FILE;
const view = [left, top, wide, high].join(" ");
const HANDLES = [0, 0.5, 1].flatMap((across) =>
  [0, 0.5, 1]
    .filter((down) => across !== 0.5 || down !== 0.5)
    .map((down) => [
      left - OFF + across * (wide + 2 * OFF) - HANDLE / 2,
      top - OFF + down * (high + 2 * OFF) - HANDLE / 2,
    ]),
);

/** The design as it lies on the screen, picked: flat inks, its frame and the handles to pull it by. */
export function DesignFile() {
  return (
    <svg aria-hidden="true" viewBox={view} className="block h-auto w-full overflow-visible">
      {/* A drawing of its own cuts the print off at the file's edge. */}
      <svg x={left} y={top} width={wide} height={high} viewBox={view}>
        <path d={`M${left} ${top}h${wide}v${high}h${-wide}z`} fill="var(--stock-white)" />
        <path d={PRINT.first} fill="var(--tried-ink)" />
        <path d={PRINT.second} fill="var(--tried-second)" />
        <PieceLight
          sun={
            <>
              <path d={starPath(LIGHT.x, LIGHT.star, 105)} fill="var(--tried-ink)" />
              <circle cx={LIGHT.x} cy={LIGHT.sun} r={9.5 * MM} fill="var(--tried-second)" />
            </>
          }
        />
        <g fill="var(--tried-ink)">
          <PrintedName x={FRONT / 2} y={878} mm={MM} />
        </g>
      </svg>
      <path
        d={`M${left - OFF} ${top - OFF}h${wide + 2 * OFF}v${high + 2 * OFF}h${-wide - 2 * OFF}z`}
        fill="none"
        stroke="var(--stock-paper)"
        strokeWidth="5"
      />
      {HANDLES.map(([x, y]) => (
        <path
          key={`${x} ${y}`}
          d={`M${x} ${y}h${HANDLE}v${HANDLE}h${-HANDLE}z`}
          fill="var(--print-indigo)"
          stroke="var(--stock-paper)"
          strokeWidth="6"
        />
      ))}
    </svg>
  );
}

const { half, up, high: tall } = PIECE;
const suns = (radius: number, fill: string) =>
  WALL.suns.map(([x, y]) => <circle key={x} cx={x} cy={y} r={radius} fill={fill} />);

/** The proof: the cup's wall printed and cut, still flat. */
export function Proof() {
  const [first, second, paper] = ["var(--tried-ink)", "var(--tried-second)", "var(--stock-white)"];
  return (
    <svg
      aria-hidden="true"
      viewBox={[-half, -up, 2 * half, tall].map((n) => n.toFixed(1)).join(" ")}
      className="block h-auto w-full"
    >
      <path d={WALL.cut} fill={paper} />
      {WALL.first.map((d) => (
        <path key={d} d={d} fill={first} />
      ))}
      {WALL.second.map((d) => (
        <path key={d} d={d} fill={second} />
      ))}
      <PieceLight
        star={<path d={WALL.stars} fill={paper} />}
        sun={<>{suns(9.5 * WALL_MM, second)}</>}
      />
      <g fill={first}>
        <PieceNames {...NAME} mm={WALL_MM}>
          <use href="#piece-name" />
        </PieceNames>
      </g>
    </svg>
  );
}
