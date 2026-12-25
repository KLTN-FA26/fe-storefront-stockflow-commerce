import { type Place, PRINT, type Tip } from "./template";

/** The middle of either front of the cup, as an angle on its sheet. */
export const FRONTS = [-PRINT.half / 2, PRINT.half / 2] as const;

/** What stands over the hills, 14 mm left of a front's middle: the star of the season's inks, or a low sun. */
export interface Light {
  /** Its outline, around its own middle. */
  path: string;
  outline: readonly Tip[];
  /** Its place on either front. */
  places: readonly [Place, Place];
}
const LEFT_OF_MIDDLE = 14 / 282;
const placesAt = (share: number): readonly [Place, Place] => {
  const radius = PRINT.outer - share * (PRINT.outer - PRINT.inner);
  const [left, right] = FRONTS;
  return [
    { angle: left - LEFT_OF_MIDDLE, radius },
    { angle: right - LEFT_OF_MIDDLE, radius },
  ];
};
const outlineOf = (tips: readonly Tip[]) =>
  `M${tips.map(([across, up]) => `${across.toFixed(2)} ${(-up).toFixed(2)}`).join("L")}Z`;

const RAYS = [12, 4.8, 8.9, 4.8, 18.6, 4.8, 8.9, 4.8];
const ray = (turn: number, long: number): Tip => [long * Math.sin(turn), long * Math.cos(turn)];
const STAR = RAYS.flatMap((long, i) => [
  ray((i * Math.PI) / 4, long),
  ray(((i + 0.5) * Math.PI) / 4, 1.62),
]);
const SUN = Array.from({ length: 16 }, (_, i) => ray((i * Math.PI) / 8, 9.5));

export const LIGHTS: Record<"star" | "sun", Light> = {
  star: { path: outlineOf(STAR), outline: STAR, places: placesAt(0.225) },
  sun: {
    path: "M-9.5 0A9.5 9.5 0 0 1 9.5 0A9.5 9.5 0 0 1 -9.5 0Z",
    outline: SUN,
    places: placesAt(0.27),
  },
};
