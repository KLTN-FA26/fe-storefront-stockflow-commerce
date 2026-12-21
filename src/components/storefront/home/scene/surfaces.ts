import {
  CanvasTexture,
  LinearMipmapLinearFilter,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
} from "three";

import { MATERIALS } from "./palette";

/**
 * The surfaces of the set, drawn on canvases when the scene starts: paper fibre, kraft board with its tape and
 * printed marks, plank grain, sealed concrete, tyre tread. Nothing is fetched, and every drawing is seeded so the
 * stills come out the same each time they are rendered.
 */

type Canvas2D = [HTMLCanvasElement, CanvasRenderingContext2D];

function canvasOf(width: number, height: number): Canvas2D {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: false });
  if (!ctx) throw new Error("2D canvas is not available");
  return [canvas, ctx];
}

/** A small repeatable random source (mulberry32): the same seed draws the same surface. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function colourTexture(canvas: HTMLCanvasElement, repeat = false): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

function dataTexture(canvas: HTMLCanvasElement, repeat = true): CanvasTexture {
  const texture = colourTexture(canvas, repeat);
  texture.colorSpace = NoColorSpace;
  return texture;
}

/** Turns a grey height drawing into a tangent-space normal map (wrapping at the edges). */
function normalFromHeight(source: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const { width: w, height: h } = source;
  const from = source.getContext("2d")?.getImageData(0, 0, w, h).data;
  const [canvas, ctx] = canvasOf(w, h);
  if (!from) return canvas;
  const out = ctx.createImageData(w, h);
  const at = (x: number, y: number) => from[(((y + h) % h) * w + ((x + w) % w)) * 4]! / 255;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = (dx / length) * 127.5 + 127.5;
      out.data[i + 1] = (-dy / length) * 127.5 + 127.5;
      out.data[i + 2] = (1 / length) * 127.5 + 127.5;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

/** Short strokes scattered over the canvas: fibres when thin and long, specks when short. */
function scatter(
  ctx: CanvasRenderingContext2D,
  random: () => number,
  count: number,
  draw: { length: [number, number]; width: [number, number]; spread: number; colours: string[] },
): void {
  const { width: w, height: h } = ctx.canvas;
  for (let stroke = 0; stroke < count; stroke += 1) {
    const x = random() * w;
    const y = random() * h;
    const angle = (random() - 0.5) * draw.spread;
    const length = draw.length[0] + random() * (draw.length[1] - draw.length[0]);
    ctx.strokeStyle = draw.colours[Math.floor(random() * draw.colours.length)]!;
    ctx.lineWidth = draw.width[0] + random() * (draw.width[1] - draw.width[0]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }
}

/** Coated paper: fine fibres in every direction, barely there until the light grazes it. */
export function paperNormal(): CanvasTexture {
  const [canvas, ctx] = canvasOf(512, 512);
  const random = seeded(11);
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, 512, 512);
  scatter(ctx, random, 5200, {
    length: [3, 14],
    width: [0.5, 1.4],
    spread: Math.PI * 2,
    colours: ["rgba(255,255,255,0.22)", "rgba(0,0,0,0.2)"],
  });
  return dataTexture(normalFromHeight(canvas, 1.6));
}

/** Kraft board: long fibres along the sheet and the flutes of the corrugation faintly showing through the liner. */
export function kraftNormal(): CanvasTexture {
  const [canvas, ctx] = canvasOf(512, 512);
  const random = seeded(23);
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 8) {
    const flute = ctx.createLinearGradient(x, 0, x + 8, 0);
    flute.addColorStop(0, "rgba(0,0,0,0.1)");
    flute.addColorStop(0.5, "rgba(255,255,255,0.1)");
    flute.addColorStop(1, "rgba(0,0,0,0.1)");
    ctx.fillStyle = flute;
    ctx.fillRect(x, 0, 8, 512);
  }
  scatter(ctx, random, 3800, {
    length: [6, 30],
    width: [0.6, 1.8],
    spread: 0.5,
    colours: ["rgba(255,255,255,0.2)", "rgba(0,0,0,0.22)"],
  });
  return dataTexture(normalFromHeight(canvas, 2.2));
}

/** The stretch film round the pallet: diagonal pulls and creases. */
export function filmNormal(): CanvasTexture {
  const [canvas, ctx] = canvasOf(512, 512);
  const random = seeded(31);
  ctx.fillStyle = "rgb(128,128,128)";
  ctx.fillRect(0, 0, 512, 512);
  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(-0.16);
  ctx.translate(-256, -256);
  scatter(ctx, random, 420, {
    length: [80, 420],
    width: [1, 5],
    spread: 0.12,
    colours: ["rgba(255,255,255,0.16)", "rgba(0,0,0,0.16)"],
  });
  ctx.restore();
  ctx.filter = "blur(1px)";
  ctx.drawImage(canvas, 0, 0);
  return dataTexture(normalFromHeight(canvas, 3));
}

/** A wall with the stripe and the handling marks; the same wall under a tape end; the taped lid; bare board. */
export type CartonFace = "side" | "taped" | "top" | "plain";

/** Width of the tape as a share of the carton's side. */
const TAPE = 0.118;
/** Where the printed stripe runs on a wall, as shares of its height from the top. */
const STRIPE = { from: 0.7, to: 0.79 } as const;

function handlingMark(
  ctx: CanvasRenderingContext2D,
  kind: number,
  x: number,
  y: number,
  s: number,
) {
  ctx.lineWidth = s * 0.07;
  ctx.strokeRect(x, y, s, s);
  ctx.beginPath();
  const cx = x + s / 2;
  if (kind === 0) {
    // This way up: two arrows on a bar.
    for (const dx of [-0.2, 0.2]) {
      ctx.moveTo(cx + dx * s, y + s * 0.74);
      ctx.lineTo(cx + dx * s, y + s * 0.28);
      ctx.moveTo(cx + (dx - 0.11) * s, y + s * 0.42);
      ctx.lineTo(cx + dx * s, y + s * 0.24);
      ctx.lineTo(cx + (dx + 0.11) * s, y + s * 0.42);
    }
    ctx.moveTo(x + s * 0.2, y + s * 0.82);
    ctx.lineTo(x + s * 0.8, y + s * 0.82);
  } else if (kind === 1) {
    // Fragile: a stemmed glass.
    ctx.moveTo(cx - s * 0.2, y + s * 0.2);
    ctx.lineTo(cx + s * 0.2, y + s * 0.2);
    ctx.quadraticCurveTo(cx + s * 0.2, y + s * 0.52, cx, y + s * 0.54);
    ctx.quadraticCurveTo(cx - s * 0.2, y + s * 0.52, cx - s * 0.2, y + s * 0.2);
    ctx.moveTo(cx, y + s * 0.54);
    ctx.lineTo(cx, y + s * 0.8);
    ctx.moveTo(cx - s * 0.15, y + s * 0.81);
    ctx.lineTo(cx + s * 0.15, y + s * 0.81);
  } else {
    // Keep dry: an umbrella.
    ctx.arc(cx, y + s * 0.5, s * 0.3, Math.PI, 0);
    ctx.lineTo(cx - s * 0.3, y + s * 0.5);
    ctx.moveTo(cx, y + s * 0.5);
    ctx.lineTo(cx, y + s * 0.76);
    ctx.arc(cx - s * 0.06, y + s * 0.76, s * 0.06, 0, Math.PI);
  }
  ctx.stroke();
}

/**
 * One face of a carton, colour and gloss side by side in two canvases. The board is drawn from fibres, specks and
 * darker edges; the walls carry the handling marks and a stripe in the visitor's print colour (one-colour flexo, so it
 * multiplies into the kraft); the taped faces carry the tape, which is what shines.
 */
export function drawCartonFace(
  colour: HTMLCanvasElement,
  gloss: HTMLCanvasElement,
  face: CartonFace,
  ink: string,
): void {
  const ctx = colour.getContext("2d");
  const rough = gloss.getContext("2d");
  if (!ctx || !rough) return;
  const { width: w, height: h } = colour;
  const random = seeded(face === "top" ? 47 : face === "plain" ? 53 : 41);

  const base = ctx.createLinearGradient(0, 0, w, h);
  base.addColorStop(0, MATERIALS.kraftLight);
  base.addColorStop(0.5, MATERIALS.kraft);
  base.addColorStop(1, "#ad8558");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  // Flutes showing through, then the fibres and specks of recycled board.
  for (let x = 0; x < w; x += w / 96) {
    ctx.fillStyle = "rgba(60,38,16,0.05)";
    ctx.fillRect(x, 0, w / 260, h);
  }
  scatter(ctx, random, 2600, {
    length: [5, 26],
    width: [0.6, 1.6],
    spread: 0.6,
    colours: ["rgba(255,236,200,0.1)", "rgba(70,44,18,0.11)", "rgba(40,25,10,0.07)"],
  });
  scatter(ctx, random, 1400, {
    length: [1, 3],
    width: [1, 2.4],
    spread: Math.PI * 2,
    colours: ["rgba(52,32,14,0.3)", "rgba(250,232,200,0.22)"],
  });
  for (let blot = 0; blot < 14; blot += 1) {
    const x = random() * w;
    const y = random() * h;
    const r = w * (0.08 + random() * 0.2);
    const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, random() > 0.5 ? "rgba(60,36,14,0.09)" : "rgba(255,238,205,0.08)");
    stain.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = stain;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // The gloss canvas is smaller: draw on it in the colour canvas's coordinates.
  rough.setTransform(gloss.width / w, 0, 0, gloss.height / h, 0, 0);
  rough.fillStyle = "rgb(232,232,232)";
  rough.fillRect(0, 0, w, h);
  scatter(rough, random, 900, {
    length: [4, 30],
    width: [1, 3],
    spread: 0.6,
    colours: ["rgba(255,255,255,0.25)", "rgba(150,150,150,0.25)"],
  });

  if (face === "side" || face === "taped") {
    // The printed stripe and a hairline over it, in the print colour the visitor picked.
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = ink;
    ctx.fillRect(0, h * STRIPE.from, w, h * (STRIPE.to - STRIPE.from));
    ctx.fillRect(0, h * (STRIPE.from - 0.028), w, h * 0.008);
    ctx.restore();
    rough.fillStyle = "rgba(175,175,175,0.8)";
    rough.fillRect(0, h * STRIPE.from, w, h * (STRIPE.to - STRIPE.from));
  }
  if (face === "side" || face === "taped") {
    ctx.strokeStyle = MATERIALS.kraftInk;
    ctx.globalAlpha = 0.82;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const s = w * 0.105;
    for (let mark = 0; mark < 3; mark += 1)
      handlingMark(ctx, mark, w * 0.6 + mark * s * 1.18, h * 0.1, s);
    ctx.globalAlpha = 1;
  }

  const tape = (x: number, y: number, tw: number, th: number) => {
    ctx.fillStyle = "rgba(196,158,104,0.9)";
    ctx.fillRect(x, y, tw, th);
    const sheen = ctx.createLinearGradient(x, 0, x + tw, 0);
    sheen.addColorStop(0, "rgba(90,60,25,0.25)");
    sheen.addColorStop(0.12, "rgba(255,240,210,0.16)");
    sheen.addColorStop(0.5, "rgba(255,240,210,0.02)");
    sheen.addColorStop(0.88, "rgba(255,240,210,0.14)");
    sheen.addColorStop(1, "rgba(90,60,25,0.25)");
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, tw, th);
    rough.fillStyle = "rgb(70,70,70)";
    rough.fillRect(x, y, tw, th);
    // Air caught under the tape.
    for (let bubble = 0; bubble < 9; bubble += 1) {
      const bx = x + random() * tw;
      const by = y + random() * th;
      ctx.fillStyle = "rgba(255,244,220,0.12)";
      ctx.beginPath();
      ctx.ellipse(bx, by, tw * 0.05, tw * (0.08 + random() * 0.2), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  if (face === "top") {
    // The seam where the two outer flaps meet, and the tape across it.
    ctx.fillStyle = "rgba(40,24,10,0.7)";
    ctx.fillRect(w * 0.5 - w * 0.004, 0, w * 0.008, h);
    tape(w * (0.5 - TAPE / 2), 0, w * TAPE, h);
  } else if (face === "taped") {
    const end = h * 0.17;
    tape(w * (0.5 - TAPE / 2), 0, w * TAPE, end);
    // The torn end.
    ctx.fillStyle = "rgba(196,158,104,0.9)";
    ctx.beginPath();
    ctx.moveTo(w * (0.5 - TAPE / 2), end);
    for (let tooth = 0; tooth <= 12; tooth += 1)
      ctx.lineTo(w * (0.5 - TAPE / 2) + (w * TAPE * tooth) / 12, end + (tooth % 2) * h * 0.008);
    ctx.lineTo(w * (0.5 + TAPE / 2), end);
    ctx.fill();
  }

  // Edges worn darker, where the liner is creased over the fold.
  for (const [x0, y0, x1, y1] of [
    [0, 0, w * 0.05, 0],
    [w, 0, w * 0.95, 0],
    [0, 0, 0, h * 0.05],
    [0, h, 0, h * 0.95],
  ] as const) {
    const edge = ctx.createLinearGradient(x0, y0, x1, y1);
    edge.addColorStop(0, "rgba(74,46,20,0.42)");
    edge.addColorStop(1, "rgba(74,46,20,0)");
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, w, h);
  }
  scatter(ctx, random, 60, {
    length: [8, 46],
    width: [1, 2.5],
    spread: 0.3,
    colours: ["rgba(255,240,214,0.2)"],
  });
}

export interface CartonSkins {
  maps: Record<CartonFace, CanvasTexture>;
  gloss: Record<CartonFace, CanvasTexture>;
  /** Draws the three faces again with another print colour. */
  draw(ink: string): void;
}

export function cartonSkins(): CartonSkins {
  const faces: CartonFace[] = ["side", "taped", "top", "plain"];
  const colour = Object.fromEntries(faces.map((face) => [face, canvasOf(1024, 1024)[0]])) as Record<
    CartonFace,
    HTMLCanvasElement
  >;
  const rough = Object.fromEntries(faces.map((face) => [face, canvasOf(512, 512)[0]])) as Record<
    CartonFace,
    HTMLCanvasElement
  >;
  const maps = Object.fromEntries(
    faces.map((face) => [face, colourTexture(colour[face])]),
  ) as Record<CartonFace, CanvasTexture>;
  const gloss = Object.fromEntries(
    faces.map((face) => [face, dataTexture(rough[face], false)]),
  ) as Record<CartonFace, CanvasTexture>;
  return {
    maps,
    gloss,
    draw(ink) {
      for (const face of faces) {
        drawCartonFace(colour[face], rough[face], face, ink);
        maps[face].needsUpdate = true;
        gloss[face].needsUpdate = true;
      }
    },
  };
}

/** The cut edge of corrugated board: two liners and the wave between them. Repeats along the edge. */
export function corrugatedEdge(): CanvasTexture {
  const [canvas, ctx] = canvasOf(256, 64);
  ctx.fillStyle = "#9a7448";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#3b2612";
  ctx.fillRect(0, 10, 256, 44);
  ctx.strokeStyle = MATERIALS.kraftLight;
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let x = -8; x <= 264; x += 2) {
    const y = 32 + Math.sin((x / 256) * Math.PI * 2 * 8) * 17;
    if (x === -8) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = MATERIALS.kraft;
  ctx.fillRect(0, 0, 256, 11);
  ctx.fillRect(0, 53, 256, 11);
  return colourTexture(canvas, true);
}

/** A sawn plank: grain along the length, a knot or two. `seed` gives each plank of the pallet its own. */
export function plankGrain(seed: number): CanvasTexture {
  const [canvas, ctx] = canvasOf(1024, 128);
  const random = seeded(seed);
  const base = ctx.createLinearGradient(0, 0, 0, 128);
  base.addColorStop(0, "#b9996d");
  base.addColorStop(0.5, MATERIALS.wood);
  base.addColorStop(1, "#9c7d55");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1024, 128);
  for (let line = 0; line < 90; line += 1) {
    const y = random() * 128;
    ctx.strokeStyle = random() > 0.4 ? "rgba(84,58,30,0.2)" : "rgba(240,220,180,0.14)";
    ctx.lineWidth = 0.6 + random() * 2.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    const sway = (random() - 0.5) * 14;
    ctx.bezierCurveTo(340, y + sway, 680, y - sway, 1024, y + (random() - 0.5) * 8);
    ctx.stroke();
  }
  for (let knot = 0; knot < 2; knot += 1) {
    const x = 80 + random() * 860;
    const y = 30 + random() * 70;
    for (let ring = 4; ring > 0; ring -= 1) {
      ctx.strokeStyle = `rgba(70,46,22,${0.12 + (4 - ring) * 0.09})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, ring * 9, ring * 4.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(58,36,16,0.6)";
    ctx.beginPath();
    ctx.ellipse(x, y, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  scatter(ctx, random, 500, {
    length: [2, 8],
    width: [0.6, 1.4],
    spread: 0.2,
    colours: ["rgba(60,40,20,0.2)"],
  });
  return colourTexture(canvas, true);
}

/**
 * The dock's sealed concrete: mottled colour and, more important, mottled gloss, so the lights of the set lie on it
 * in broken streaks and not as one mirror. One tile covers several units and repeats.
 */
export function concrete(): { map: CanvasTexture; gloss: CanvasTexture } {
  const [colour, ctx] = canvasOf(1024, 1024);
  const [rough, rctx] = canvasOf(1024, 1024);
  const random = seeded(59);
  ctx.fillStyle = "rgb(150,150,146)";
  ctx.fillRect(0, 0, 1024, 1024);
  rctx.fillStyle = "rgb(118,118,118)";
  rctx.fillRect(0, 0, 1024, 1024);
  for (let blot = 0; blot < 150; blot += 1) {
    const x = random() * 1024;
    const y = random() * 1024;
    const r = 30 + random() * 190;
    // Drawn nine times, shifted by a tile, so the mottling runs over the edges and the repeat shows no seam.
    for (const ox of [-1024, 0, 1024]) {
      for (const oy of [-1024, 0, 1024]) {
        const light = random() > 0.5;
        const cloud = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        cloud.addColorStop(0, light ? "rgba(205,205,198,0.16)" : "rgba(70,70,66,0.18)");
        cloud.addColorStop(1, "rgba(128,128,128,0)");
        ctx.fillStyle = cloud;
        ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        const sheen = rctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        sheen.addColorStop(0, light ? "rgba(60,60,60,0.3)" : "rgba(215,215,215,0.3)");
        sheen.addColorStop(1, "rgba(128,128,128,0)");
        rctx.fillStyle = sheen;
        rctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  }
  scatter(ctx, random, 5000, {
    length: [1, 3],
    width: [1, 2],
    spread: Math.PI * 2,
    colours: ["rgba(40,40,38,0.22)", "rgba(225,225,220,0.14)"],
  });
  scatter(rctx, random, 2600, {
    length: [1, 4],
    width: [1, 2.5],
    spread: Math.PI * 2,
    colours: ["rgba(235,235,235,0.3)"],
  });
  return { map: colourTexture(colour, true), gloss: dataTexture(rough) };
}

/** The yellow and black edge of the dock, scuffed by years of tyres. Repeats along the edge. */
export function hazardStripes(): CanvasTexture {
  const [canvas, ctx] = canvasOf(256, 128);
  const random = seeded(67);
  ctx.fillStyle = MATERIALS.hazard;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = MATERIALS.hazardDark;
  for (let x = -128; x < 256; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.lineTo(x + 64, 128);
    ctx.lineTo(x + 192, 0);
    ctx.lineTo(x + 128, 0);
    ctx.fill();
  }
  scatter(ctx, random, 700, {
    length: [2, 22],
    width: [1, 3],
    spread: 0.5,
    colours: ["rgba(30,30,28,0.3)", "rgba(120,110,90,0.25)"],
  });
  return colourTexture(canvas, true);
}

/** The slats of the truck's roll-up door, as colour and as relief. One tile is one slat. */
export function shutterSlats(): { map: CanvasTexture; bump: CanvasTexture } {
  const [canvas, ctx] = canvasOf(64, 64);
  const slat = ctx.createLinearGradient(0, 0, 0, 64);
  slat.addColorStop(0, "#f4f4f1");
  slat.addColorStop(0.78, "#e2e3df");
  slat.addColorStop(0.9, "#8b8d8c");
  slat.addColorStop(1, "#d9dad6");
  ctx.fillStyle = slat;
  ctx.fillRect(0, 0, 64, 64);
  const [height, hctx] = canvasOf(64, 64);
  const relief = hctx.createLinearGradient(0, 0, 0, 64);
  relief.addColorStop(0, "rgb(170,170,170)");
  relief.addColorStop(0.7, "rgb(255,255,255)");
  relief.addColorStop(0.9, "rgb(0,0,0)");
  relief.addColorStop(1, "rgb(170,170,170)");
  hctx.fillStyle = relief;
  hctx.fillRect(0, 0, 64, 64);
  return { map: colourTexture(canvas, true), bump: dataTexture(height) };
}

/** Tyre tread as relief: blocks in a herringbone, one tile repeated round the wheel. */
export function tyreTread(): CanvasTexture {
  const [canvas, ctx] = canvasOf(128, 256);
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 128, 256);
  ctx.strokeStyle = "black";
  ctx.lineWidth = 12;
  for (const y of [78, 128, 178]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.lineWidth = 10;
  for (let x = 0; x <= 128; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 26, 70);
    ctx.moveTo(x + 26, 186);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  return dataTexture(canvas);
}

/** What the truck's box carries besides the stripe: the storefront's own logo and wordmark, as the header shows them. */
export interface TruckBrand {
  /** The logo, once loaded; nothing is drawn in its place before. */
  logo: CanvasImageSource | null;
  primary: string;
  accent: string;
  accentColour: string;
}

/**
 * The paint on one side of the truck's box: the logo and wordmark, and a band and a hairline in the visitor's print
 * colour that end in a slanted block at the rear. Transparent elsewhere, so the white paint shows. `rearAtLeft` is
 * the far side, where the truck's rear is on the left of the panel: the stripe is mirrored, the lettering is not.
 */
export function drawTruckLivery(
  canvas: HTMLCanvasElement,
  ink: string,
  brand: TruckBrand,
  rearAtLeft = false,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (rearAtLeft) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.fillStyle = ink;
  ctx.fillRect(0, h * 0.7, w, h * 0.12);
  ctx.fillRect(0, h * 0.645, w, h * 0.014);
  ctx.beginPath();
  ctx.moveTo(w * 0.82, h * 0.7);
  ctx.lineTo(w * 0.9, h * 0.3);
  ctx.lineTo(w, h * 0.3);
  ctx.lineTo(w, h * 0.7);
  ctx.fill();
  ctx.restore();

  const size = h * 0.2;
  ctx.font = `800 ${Math.round(size)}px "Inter Tight", Inter, system-ui, "Segoe UI", sans-serif`;
  ctx.textBaseline = "middle";
  const mark = brand.logo ? size * 1.5 : 0;
  const gap = brand.logo ? size * 0.28 : 0;
  const first = ctx.measureText(brand.primary).width;
  const whole = mark + gap + first + ctx.measureText(brand.accent).width;
  const left = (rearAtLeft ? w * 0.56 : w * 0.44) - whole / 2;
  const middle = h * 0.36;
  if (brand.logo) ctx.drawImage(brand.logo, left, middle - mark / 2, mark, mark);
  ctx.fillStyle = MATERIALS.stage;
  ctx.fillText(brand.primary, left + mark + gap, middle);
  ctx.fillStyle = brand.accentColour;
  ctx.fillText(brand.accent, left + mark + gap + first, middle);
}

/** A number plate with the script's plate, which is not a real one. */
export function numberPlate(text: string): CanvasTexture {
  const [canvas, ctx] = canvasOf(384, 128);
  ctx.fillStyle = "#f3f2ec";
  ctx.fillRect(0, 0, 384, 128);
  ctx.strokeStyle = "#1c1d1b";
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 368, 112);
  ctx.fillStyle = "#1c1d1b";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "700 62px ui-monospace, 'Cascadia Mono', Consolas, monospace";
  ctx.fillText(text, 192, 68);
  return colourTexture(canvas);
}

/** The waybill pouch on the truck's side: a barcode and the script's waybill number. */
export function waybillSticker(code: string): CanvasTexture {
  const [canvas, ctx] = canvasOf(512, 288);
  ctx.fillStyle = MATERIALS.label;
  ctx.fillRect(0, 0, 512, 288);
  ctx.fillStyle = MATERIALS.labelInk;
  ctx.font = "700 30px system-ui, 'Segoe UI', sans-serif";
  ctx.fillText("MÃ VẬN ĐƠN", 32, 54);
  let x = 32;
  for (let bar = 0; x < 480; bar += 1) {
    const width = ((bar * 5) % 4) + 2;
    if (bar % 2 === 0) ctx.fillRect(x, 78, width, 110);
    x += width;
  }
  ctx.font = "600 34px ui-monospace, 'Cascadia Mono', Consolas, monospace";
  ctx.fillText(code, 32, 244);
  return colourTexture(canvas);
}

/** A blank canvas and its colour texture, for drawings that change (the livery). */
export function paintedTexture(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; texture: CanvasTexture } {
  const [canvas] = canvasOf(width, height);
  return { canvas, texture: colourTexture(canvas) };
}
