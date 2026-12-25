import { HILLS, MASTER_EDGES, NAME_WIDE, setCupName } from "../../cup-print/artwork";
import { band, type Edge } from "../../cup-print/bands";
import { drawName } from "../../cup-print/lettering";
import { inkCalled } from "../../home/cup-demo-artwork";
import { printedName } from "../cup-name";

/*
 * A stretch of the visitor's print, in millimetres as printed: the name with the bare paper round it, and over it one
 * range of hills exactly as long as the picture, so that two pictures side by side join.
 */
const LEAST = { wide: 78, high: 44 } as const;
/** From the picture's upper edge down to the highest hill (the line of light over it takes five of these), from the lowest
 * to the name, and under the name. */
const OVER = 8.5;
const BETWEEN = 4.5;
const UNDER = 6;

const { crest, foot } = MASTER_EDGES;
const round = Array.from({ length: 73 }, (_, i) => (i * Math.PI) / 36);
const HIGHEST = Math.min(...round.map(crest));
const LOWEST = Math.max(...round.map(foot));

const MM_IN_AN_INCH = 25.4;

/**
 * Draws it as a picture of `dpi` points an inch: the canvas gets as many points as such a picture has, whatever the size
 * it is shown at (`aspect`, width by height), and is clear where the paper shows. Load the lettering first.
 */
export function drawSample(
  canvas: HTMLCanvasElement,
  { ink, name, dpi, aspect }: { ink: string; name: string; dpi: number; aspect: number },
): void {
  const wide = Math.max(LEAST.wide, LEAST.high * aspect);
  const high = wide / aspect;
  const scale = dpi / MM_IN_AN_INCH;
  canvas.width = Math.round(wide * scale);
  canvas.height = Math.round(high * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { colour, second } = inkCalled(ink);
  // To the last point of either side: a half covered one would let the paper through where two pictures join.
  ctx.scale(canvas.width / wide, canvas.height / high);
  const set = setCupName(ctx, printedName(name), NAME_WIDE);
  const line = high - UNDER;

  // The hills take what is left over the name.
  const tall = (line - set.tall - set.above - BETWEEN - OVER) / (LOWEST - HIGHEST);
  const edge = (at: (turn: number) => number): Edge =>
    Array.from({ length: Math.ceil(2 * wide) + 5 }, (_, i) => {
      const x = i / 2 - 1;
      return [x, OVER + (at((x / wide - 0.5) * 2 * Math.PI) - HIGHEST) * tall] as const;
    });
  const [upper, lower] = [edge(crest), edge(foot)];
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, wide, high);
  ctx.globalCompositeOperation = "destination-out";
  band(ctx, upper, lower, HILLS.light[0], HILLS.light[1]);
  band(
    ctx,
    upper,
    upper.map(([x]) => [x, high + 1] as const),
    0,
    1,
  );
  ctx.globalCompositeOperation = "source-over";
  for (const [from, to] of HILLS.ground) band(ctx, upper, lower, from, to);
  ctx.fillStyle = second;
  for (const [from, to] of HILLS.second) band(ctx, upper, lower, from, to);
  ctx.fillStyle = colour;
  drawName(ctx, set, (wide - set.wide) / 2, line - set.tall, 1, true);
}
