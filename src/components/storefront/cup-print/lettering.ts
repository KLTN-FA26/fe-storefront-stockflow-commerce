type Ctx = CanvasRenderingContext2D;

/** A typeface as the artwork needs it; every one must carry the Vietnamese letters. */
export interface Face {
  family: string;
  weight: number;
  /** Letter spacing in ems. */
  spacing: number;
  width?: CanvasFontStretch;
  /**
   * The size in pixels the letters are drawn at before they are scaled to the job. A face with an optical size axis
   * changes its shape with it, and the letters measured have to be the letters drawn.
   */
  cut: number;
  /** From one baseline to the next, in cap heights. */
  leading: number;
}

/** The room a name has, in the unit the context draws in. */
export interface Box {
  wide: number;
  /** All its lines with their marks. */
  high: number;
  /** The tallest its capitals may be. */
  cap: number;
  /** Whether a name may also break inside a word, before a capital (Stock|Flow). */
  inside?: boolean;
  /** Whether it has to stay on one line. */
  whole?: boolean;
}

export interface Setting {
  face: Face;
  /** Type size, in the box's unit. */
  size: number;
  cap: number;
  /** Each line with its width and its baseline from the first capitals' top. */
  lines: readonly { text: string; wide: number; y: number }[];
  /** The widest line, and from the first capitals' top to the last baseline. */
  wide: number;
  tall: number;
  /** What stands over the first capitals (Ổ, Ấ) and hangs under the last line. */
  above: number;
  below: number;
}

function choose(ctx: Ctx, face: Face): void {
  ctx.textRendering = "geometricPrecision";
  ctx.letterSpacing = `${face.spacing * face.cut}px`;
  ctx.font = `${face.weight} ${face.cut}px ${face.family}`;
  // Setting the font puts the width back to normal, so the width comes after it.
  ctx.fontStretch = face.width ?? "normal";
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

/** The ways a name goes on one line or two. */
function breaks(name: string, inside: boolean): string[][] {
  const at = inside ? /\s+|(?<=\p{Ll})(?=\p{Lu})/gu : /\s+/gu;
  return [
    [name],
    ...[...name.matchAll(at)].map((m) => [
      name.slice(0, m.index),
      name.slice(m.index + m[0].length),
    ]),
  ];
}

/** Sets a name as large as its box takes, on one line or two, whichever gives the larger letters. */
export function setName(ctx: Ctx, name: string, face: Face, box: Box): Setting {
  choose(ctx, face);
  const em = face.cut;
  const cap = ctx.measureText("H").actualBoundingBoxAscent / em;
  const ways = breaks(name.replace(/\s+/g, " ").trim() || " ", box.inside ?? false);
  const settings = (box.whole ? ways.slice(0, 1) : ways).map((texts): Setting => {
    const inked = texts.map((text) => {
      const m = ctx.measureText(text);
      return {
        text,
        wide: Math.max(0.01, (m.actualBoundingBoxRight + m.actualBoundingBoxLeft) / em),
        above: Math.max(0, m.actualBoundingBoxAscent / em - cap),
        below: Math.max(0, m.actualBoundingBoxDescent / em),
      };
    });
    const [first, last] = [inked[0]!, inked.at(-1)!];
    // Lines stand at the face's own distance, further apart only where a tail would meet a mark.
    const step = Math.max(face.leading * cap, cap + first.below + last.above + 0.05);
    const wide = Math.max(...inked.map((line) => line.wide));
    const tall = cap + step * (texts.length - 1);
    const size = Math.min(
      box.wide / wide,
      box.high / (tall + first.above + last.below),
      box.cap / cap,
    );
    return {
      face,
      size,
      cap: cap * size,
      wide: wide * size,
      tall: tall * size,
      above: first.above * size,
      below: last.below * size,
      lines: inked.map((line, i) => ({
        text: line.text,
        wide: line.wide * size,
        y: (cap + i * step) * size,
      })),
    };
  });
  // Two lines only where they make the letters clearly larger.
  const [one, ...two] = settings;
  // Of the breaks about as even as the evenest, the first: "Trà | Đường Phố", not "Trà Đường | Phố".
  const ems = (set: Setting) => set.wide / set.size;
  const best = two.find((set) => ems(set) <= 1.06 * Math.min(...two.map(ems)));
  return best && best.size > one!.size * 1.12 ? best : one!;
}

/**
 * Draws a set name with its first capitals' top left corner at (x, y); the ink itself starts at x, on every line.
 * `stretch` widens it, for a wall that is narrower there than the piece it is drawn on; `centred` sets shorter
 * lines under the middle of the longest.
 */
export function drawName(
  ctx: Ctx,
  set: Setting,
  x: number,
  y: number,
  stretch = 1,
  centred = false,
  halo = 0,
): void {
  ctx.save();
  choose(ctx, set.face);
  const scale = set.size / set.face.cut;
  ctx.translate(x, y);
  ctx.scale(scale * stretch, scale);
  for (const line of set.lines) {
    const inset = centred ? (set.wide - line.wide) / 2 / scale : 0;
    const start = ctx.measureText(line.text).actualBoundingBoxLeft;
    if (halo) {
      ctx.lineJoin = "round";
      ctx.lineWidth = (halo * 2) / scale;
      ctx.strokeText(line.text, inset + start, line.y / scale);
    }
    ctx.fillText(line.text, inset + start, line.y / scale);
  }
  ctx.restore();
}
