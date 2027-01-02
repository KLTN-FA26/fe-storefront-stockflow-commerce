import { band, type Edge } from "./bands";
import { CUP_FACE } from "./fonts";
import { drawName, type Setting, setName } from "./lettering";

/**
 * "Dòng chảy", the print of the sample cup: bands that flow round the wall as a range of hills, gathering in the
 * valley and opening over the crest, on a deep flat ground, with the shop's name on the bare paper at their foot. At
 * Christmas one star stands over the valley; every other day a low sun does.
 *
 * Pure drawing: a canvas, an ink and a name go in. The canvas comes out holding ink only and is clear where the paper
 * shows, so the same print lies on white board, kraft, clear plastic or a photograph. Load the lettering first
 * (`loadCupFace`), or the name is set in the browser's own face.
 */

export type Edition = "thuong" | "noel";

export interface CupInk {
  name: string;
  /** The ground, and the name. */
  colour: string;
  /** The second ink, for the hills. */
  second: string;
}

/**
 * Two flat inks a print, in the colours of the dots a press lays (content/methods/ink.ts): the second is the dot's own,
 * the ground a step deeper, so that the bare paper and its words read on it (5.5:1 and up).
 */
export const CUP_INKS: Record<Edition, readonly CupInk[]> = {
  noel: [
    { name: "Xanh dương", colour: "#0b5c9e", second: "#ffd948" },
    { name: "Hồng sen", colour: "#b3145c", second: "#ffd948" },
  ],
  thuong: [
    { name: "Cam", colour: "#a8380e", second: "#ffd948" },
    { name: "Xanh chàm", colour: "#17397a", second: "#2696ca" },
    { name: "Xanh lá", colour: "#1a6b42", second: "#ffd948" },
    { name: "Đen", colour: "#2a201d", second: "#d62c70" },
  ],
};
const SECOND = new Map(
  [...CUP_INKS.noel, ...CUP_INKS.thuong].map((ink) => [ink.colour, ink.second]),
);
/** For an ink that is not in the list. */
const OTHER_SECOND = "#ffd948";

/** One front of the 12 oz cup, half its middle circumference, in millimetres: the unit everything is drawn in. */
const FRONT = 117.81;
/** How long the cup's wall is at the print's top and foot, as shares of its middle. */
const TAPER = [1.178, 0.8] as const;
type Taper = readonly [number, number];
const wallAt = (share: number, taper: Taper = TAPER) => taper[0] + (taper[1] - taper[0]) * share;

/** Below this height, in millimetres, the star and the name would run into the hills between them. */
const LOWEST = 75;
/**
 * How many fronts go round a wall of these proportions: the cup's two, and six round a bowl's low one. Always four more
 * than before: the lens looks at a quarter of the way along, where a name then stands.
 */
const frontsOf = (aspect: number) => {
  const least = Math.ceil((LOWEST * aspect) / FRONT);
  return 2 + 4 * Math.max(0, Math.ceil((least - 2) / 4));
};

/** Bare paper: the ink is cut away. */
const PAPER = "paper";

type Ctx = CanvasRenderingContext2D;

function fillWith(ctx: Ctx, fill: string): void {
  ctx.globalCompositeOperation = fill === PAPER ? "destination-out" : "source-over";
  ctx.fillStyle = fill === PAPER ? "#000" : fill;
}

/**
 * The hills' two master edges, as shares of the height; `turn` is how far round the front, in radians. The inner sine
 * leans each wave over, steep on one flank and long on the other. They never come closer than a sixteenth of the
 * height, so the finest line stays above 0.3 mm on the cup.
 */
const crest = (turn: number) =>
  0.503 - 0.165 * Math.cos(turn - 0.62 + 0.42 * Math.sin(turn - 0.62));
const foot = (turn: number) => 0.768 + 0.046 * Math.cos(turn + 0.5 + 0.2 * Math.sin(turn + 0.5));

/** Where the hills run, for a check of their thinnest place. */
export const MASTER_EDGES = { crest, foot } as const;

/** The bands, in shares of the way from the crest line to the foot line: the ground shows between them. */
export const HILLS = {
  /** A line of light over the range; it runs into the crest where the bands gather. */
  light: [-0.21, -0.155],
  second: [
    [0.06, 0.4],
    [0.78, 0.9],
  ],
  ground: [[0.475, 0.7]],
} as const;

/** A star of eight hollow-sided rays, the one that points down the longest. */
function star(ctx: Ctx, x: number, y: number, size: number): void {
  const reach = [1, 0.4, 0.74, 0.4, 1.55, 0.4, 0.74, 0.4];
  const tip = (turn: number, r: number) =>
    [x + size * r * Math.sin(turn), y - size * r * Math.cos(turn)] as const;
  ctx.beginPath();
  reach.forEach((long, i) => {
    ctx.lineTo(...tip((i * Math.PI) / 4, long));
    ctx.lineTo(...tip(((i + 0.5) * Math.PI) / 4, 0.135));
  });
  ctx.fill();
}

/** How much of the material is printed, and what the material is. */
export interface Print {
  /**
   * `ALL`: the ground goes all the way round. `1` or `2`: only the hills, the star or the sun and the name, on one
   * front or on both, on the bare material; the hills run out to a point at either side.
   */
  sides?: "ALL" | 1 | 2;
  /** On clear plastic white has to be printed: it lies where paper would show. The name needs none. */
  clear?: boolean;
  /** How long the wall is at the print's top and foot, as shares of its middle, where it narrows other than the cup's. */
  taper?: Taper;
}
const WHITE = "#f7f4ec";
/** Where the hills of a single front have their middle, and how far they run to either side, in radians. */
const FRONT_HILLS = { middle: 0.28, reach: 2.35 } as const;
/** On a cup such a print keeps inside a frame of 60 mm (the seeded print rules); a bag's front has no such limit. */
const FRAME = 58;

/**
 * Draws the whole print into `canvas`, filling it. A band as long as a cup's wall carries the name twice, a quarter
 * and three quarters of the way along, and a longer one more often; anything squarer, such as a bag's face, once in the
 * middle. The left and right ends always meet.
 */
export function drawCupArtwork(
  canvas: HTMLCanvasElement,
  ink: string,
  text: string,
  edition: Edition = "noel",
  { sides = "ALL", clear = false, taper = TAPER }: Print = {},
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const aspect = canvas.width / canvas.height;
  const round = aspect > 1.6;
  const wide = round ? frontsOf(aspect) * FRONT : FRONT;
  const high = (wide * canvas.height) / canvas.width;
  const second = SECOND.get(ink) ?? OTHER_SECOND;

  ctx.setTransform(canvas.width / wide, 0, 0, canvas.height / high, 0, 0);
  ctx.clearRect(0, 0, wide, high);
  // Low on the cup its wall is shorter than the print: letters are drawn wider there to come out true.
  const narrowing = round ? wallAt(NAME_LINE, taper) : 1;
  const lamp = (x: number, starInk: string) => {
    if (edition === "noel") {
      fillWith(ctx, starInk);
      return star(ctx, x - 14, high * 0.225, 12);
    }
    fillWith(ctx, second);
    ctx.beginPath();
    // Drawn a little narrow, because the wall is longer up there, so that it stands round on the cup.
    const narrow = round ? wallAt(0.27, taper) : 1;
    ctx.ellipse(x - 14, high * 0.27, 9.5 / narrow, 9.5, 0, 0, 2 * Math.PI);
    ctx.fill();
  };

  if (sides !== "ALL") {
    const { middle, reach } = FRONT_HILLS;
    const small = round ? (FRAME * Math.PI) / (reach * FRONT) : 1;
    for (let side = 0; side < (round ? sides : 1); side += 1) {
      const x = FRONT * (side + 0.5);
      const run = (at: (turn: number) => number): Edge =>
        Array.from({ length: 161 }, (_, i) => {
          const turn = middle + (i / 80 - 1) * reach;
          return [x + (turn * FRONT) / (2 * Math.PI), at(turn) * high] as const;
        });
      const swell = (turn: number) => Math.cos(((turn - middle) / reach) * (Math.PI / 2)) ** 0.8;
      ctx.save();
      // Drawn smaller about its own middle, and set above the name.
      ctx.translate(
        x - (round ? (small * middle * FRONT) / (2 * Math.PI) : 0),
        high * (round ? 0.56 : 0),
      );
      ctx.scale(small, small);
      ctx.translate(-x, high * (round ? -0.56 : 0));
      const upper = run(crest);
      const lower = run((turn) => crest(turn) + (foot(turn) - crest(turn)) * swell(turn));
      if (clear) {
        fillWith(ctx, WHITE);
        band(ctx, upper, lower, HILLS.light[0] - 0.05, 0.95);
      }
      fillWith(ctx, ink);
      for (const share of [HILLS.light, ...HILLS.ground])
        band(ctx, upper, lower, share[0], share[1]);
      fillWith(ctx, second);
      for (const share of HILLS.second) band(ctx, upper, lower, share[0], share[1]);
      lamp(x, clear ? WHITE : ink);
      ctx.restore();
      fillWith(ctx, ink);
      nameAt(ctx, text, x, high * NAME_LINE, narrowing, round ? FRAME : NAME_WIDE);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    return;
  }

  fillWith(ctx, ink);
  ctx.fillRect(0, 0, wide, high);

  const edge = (at: (turn: number) => number): Edge =>
    Array.from({ length: Math.ceil(wide * 2) + 5 }, (_, i) => {
      const x = i / 2 - 1;
      return [x, at(((x - FRONT / 2) * 2 * Math.PI) / FRONT) * high] as const;
    });
  const [upper, lower] = [edge(crest), edge(foot)];
  fillWith(ctx, PAPER);
  band(ctx, upper, lower, HILLS.light[0], HILLS.light[1]);
  band(
    ctx,
    upper,
    edge(() => 1.01),
    0,
    1,
  );
  fillWith(ctx, second);
  for (const share of HILLS.second) band(ctx, upper, lower, share[0], share[1]);
  fillWith(ctx, ink);
  for (const share of HILLS.ground) band(ctx, upper, lower, share[0], share[1]);

  for (let x = FRONT / 2; x < wide; x += FRONT) {
    lamp(x, PAPER);
    fillWith(ctx, ink);
    nameAt(ctx, text, x, high * NAME_LINE, narrowing);
  }
  if (clear) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = WHITE;
    ctx.fillRect(0, 0, wide, high);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
}

/** Where the name's last line stands, down the print: clear of the 8 mm over the foot that a press leaves bare. */
const NAME_LINE = 0.925;

/** The most a name may take of its front, across: of a flat one, and of the cup's own, whose wall is shorter there. */
export const NAME_WIDE = 63;
export const NAME_ROUND = NAME_WIDE * wallAt(NAME_LINE);

/** Sets a name, already in capitals, as it stands on the cup, `wide` millimetres at most. */
export function setCupName(ctx: Ctx, name: string, wide: number): Setting {
  const face = {
    family: CUP_FACE,
    weight: 650,
    spacing: name.length > 10 ? 0.035 : 0.1,
    cut: 64,
    leading: 1.62,
  };
  return setName(ctx, name, face, {
    wide,
    high: 12.2,
    // A short name has the room to be larger.
    cap: name.length <= 5 ? 8.4 : 7.2,
    whole: name.length <= 16,
  });
}

/** The name in spaced capitals, its middle at x and its last line on y. `narrowing`: how long the wall is there, 1 for a flat face. */
function nameAt(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  narrowing: number,
  wide = NAME_WIDE,
): void {
  const name = text.normalize("NFC").trim().toLocaleUpperCase("vi");
  if (!name) return;
  const stretch = 1 / narrowing;
  const set = setCupName(ctx, name, wide / stretch);
  drawName(ctx, set, x - (set.wide * stretch) / 2, y - set.tall, stretch, true);
}
