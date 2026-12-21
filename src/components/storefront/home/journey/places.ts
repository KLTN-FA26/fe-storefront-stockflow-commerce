/** The stage's fixed colours the painted places are built from. */
const MATERIALS = { stage: "#1a1b18" };

/** A repeatable random source (mulberry32), so a place is painted the same on every visit. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The place behind each beat, painted on a canvas until its photograph is supplied (`LANDING_ASSETS` B1 to B5): a
 * design desk, a sales office, the print floor, the warehouse aisle, the yard at dusk. They are painted the way a
 * long lens would see them - dark, soft, a few lamps - because they stand far behind the object and out of focus;
 * the right-hand middle of each is left calm for the object to stand against.
 */
export const BACKDROP_SIZE = { width: 1280, height: 720 } as const;
export const BACKDROP_COUNT = 5;

type Painter = (ctx: CanvasRenderingContext2D, ink: string) => void;

const W = BACKDROP_SIZE.width;
const H = BACKDROP_SIZE.height;

function wall(ctx: CanvasRenderingContext2D, top: string, middle: string, bottom: string) {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, top);
  gradient.addColorStop(0.62, middle);
  gradient.addColorStop(1, bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
}

function glow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  colour: string,
  alpha: number,
) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, colour);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;
  ctx.fillStyle = gradient;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

/** A cone of light falling from a lamp. */
function shaft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  spread: number,
  length: number,
  colour: string,
  alpha: number,
  lean = 0,
) {
  const gradient = ctx.createLinearGradient(x, y, x + lean, y + length);
  gradient.addColorStop(0, colour);
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.lineTo(x + 6, y);
  ctx.lineTo(x + lean + spread, y + length);
  ctx.lineTo(x + lean - spread, y + length);
  ctx.fill();
  ctx.restore();
}

function rounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Beat 1 and the opening screen: the design desk, a monitor with the cup's band on its artboard, swatches. */
const designDesk: Painter = (ctx, ink) => {
  wall(ctx, "#15181b", "#20262a", "#121413");
  // Shelf with rolls of proofs and sample cups, top left.
  ctx.fillStyle = "#2b3034";
  ctx.fillRect(40, 196, 430, 10);
  for (let n = 0; n < 7; n += 1) {
    ctx.fillStyle = n % 3 === 0 ? "#3a4046" : "#30353a";
    const x = 64 + n * 58;
    ctx.beginPath();
    ctx.moveTo(x, 196);
    ctx.lineTo(x + 6, 132 + (n % 2) * 14);
    ctx.lineTo(x + 36, 132 + (n % 2) * 14);
    ctx.lineTo(x + 30, 196);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(-130, 0);
  // The monitor: its light is the print colour the visitor picked.
  glow(ctx, 860, 300, 520, ink, 0.34);
  glow(ctx, 860, 300, 300, "#dfeaf2", 0.2);
  ctx.fillStyle = "#0c0e10";
  rounded(ctx, 560, 96, 600, 372, 14);
  ctx.fillStyle = "#e4ebf0";
  rounded(ctx, 574, 110, 572, 344, 6);
  ctx.fillStyle = "#c9d2d9";
  ctx.fillRect(574, 110, 572, 26);
  ctx.fillRect(574, 136, 44, 318);
  // The artboard: the cup's unrolled band.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(668, 206, 430, 176);
  ctx.fillStyle = ink;
  ctx.fillRect(668, 250, 430, 90);
  ctx.fillStyle = "#ffffff";
  for (const x of [776, 990]) {
    ctx.beginPath();
    ctx.arc(x, 295, 36, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(20,40,60,0.5)";
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(656, 194, 454, 200);
  ctx.setLineDash([]);
  ctx.fillStyle = "#0c0e10";
  ctx.fillRect(830, 468, 60, 60);
  rounded(ctx, 760, 524, 200, 14, 6);
  ctx.restore();
  // A desk lamp's warm pool and the fan of colour swatches under it.
  shaft(ctx, 330, 300, 190, 330, "rgba(255,214,160,0.55)", 0.3, 40);
  const chips = ["#1565c0", "#1b7a3d", "#6b3fa0", "#b45309", "#d9d6cc", "#2c2e2b"];
  chips.forEach((chip, n) => {
    ctx.save();
    ctx.translate(360, 640);
    ctx.rotate(-0.7 + n * 0.22);
    ctx.fillStyle = "#ecebe6";
    ctx.fillRect(-18, -150, 46, 150);
    ctx.fillStyle = chip;
    ctx.fillRect(-18, -150, 46, 100);
    ctx.restore();
  });
};

/** Beat 2: the sales office. Daylight through blinds, binders on a shelf. */
const office: Painter = (ctx) => {
  wall(ctx, "#1b1c1a", "#2a2925", "#141412");
  // The window and its blinds.
  glow(ctx, 930, 170, 560, "#ffd9a0", 0.3);
  ctx.fillStyle = "#f3d9a8";
  ctx.fillRect(760, 30, 400, 300);
  ctx.fillStyle = "#1d1d1a";
  for (let y = 30; y < 330; y += 22) ctx.fillRect(752, y, 416, 11);
  ctx.fillRect(752, 22, 416, 12);
  ctx.fillRect(954, 30, 8, 300);
  // The light the blinds let through, falling across the wall.
  for (let n = 0; n < 9; n += 1)
    shaft(ctx, 780 + n * 44, 330, 26, 380, "rgba(255,220,170,0.5)", 0.16, -260);
  // A shelf of binders, left.
  ctx.fillStyle = "#34322c";
  ctx.fillRect(60, 380, 520, 12);
  ctx.fillRect(60, 180, 520, 10);
  const backs = ["#3d4a57", "#57483a", "#3f4d3f", "#4b4b4b", "#5a4040", "#394452"];
  const random = seeded(5);
  for (const base of [380, 180]) {
    let x = 78;
    while (x < 540) {
      const width = 26 + random() * 22;
      const height = 120 + random() * 46;
      ctx.fillStyle = backs[Math.floor(random() * backs.length)]!;
      ctx.fillRect(x, base - height, width, height);
      ctx.fillStyle = "rgba(240,236,224,0.5)";
      ctx.fillRect(x + 6, base - height + 18, width - 12, 26);
      x += width + 4;
    }
  }
  // A plant by the window.
  ctx.fillStyle = "#1f2a1f";
  for (let leaf = 0; leaf < 9; leaf += 1) {
    ctx.save();
    ctx.translate(680, 560);
    ctx.rotate(-1.2 + leaf * 0.3);
    ctx.beginPath();
    ctx.ellipse(0, -110, 20, 110, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#3a332b";
  ctx.fillRect(644, 560, 72, 90);
};

/** Beat 3: the print floor. Tube lights, the press with its rollers and lamps, the four ink drums. */
const printFloor: Painter = (ctx) => {
  wall(ctx, "#14171a", "#1e2327", "#101213");
  for (let n = 0; n < 4; n += 1) {
    const y = 40 + n * 34;
    const half = 520 - n * 90;
    glow(ctx, 640, y, half * 0.9, "#cfe6ff", 0.1);
    ctx.fillStyle = "#e9f3ff";
    ctx.fillRect(640 - half, y, half * 2, 5 - n);
  }
  // The press: a long body, towers of rollers, a delivery end.
  ctx.fillStyle = "#2a3036";
  rounded(ctx, 90, 330, 800, 250, 12);
  ctx.fillStyle = "#353c43";
  for (let tower = 0; tower < 4; tower += 1) {
    const x = 130 + tower * 185;
    rounded(ctx, x, 230, 140, 330, 10);
    ctx.fillStyle = "#11151a";
    ctx.beginPath();
    ctx.arc(x + 70, 300, 44, 0, Math.PI * 2);
    ctx.arc(x + 70, 400, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#59636d";
    ctx.beginPath();
    ctx.arc(x + 70, 300, 30, 0, Math.PI * 2);
    ctx.arc(x + 70, 400, 36, 0, Math.PI * 2);
    ctx.fill();
    // One colour to a tower.
    ctx.fillStyle = ["#19a7d8", "#d8197f", "#e8c517", "#1b1b1b"][tower]!;
    ctx.fillRect(x + 18, 480, 104, 12);
    glow(ctx, x + 112, 250, 26, tower % 2 ? "#6dff9a" : "#ffb347", 0.9);
    ctx.fillStyle = "#353c43";
  }
  // The control desk and its screen.
  ctx.fillStyle = "#23282d";
  rounded(ctx, 930, 380, 190, 200, 8);
  ctx.fillStyle = "#9fd4ff";
  ctx.fillRect(950, 396, 150, 84);
  glow(ctx, 1025, 438, 150, "#9fd4ff", 0.35);
  // Ink drums by the wall.
  ["#19a7d8", "#d8197f", "#e8c517", "#2a2a2a"].forEach((colour, n) => {
    const x = 1140 + (n % 2) * 66;
    const y = 470 + Math.floor(n / 2) * 70;
    ctx.fillStyle = "#3b4249";
    rounded(ctx, x, y, 58, 96, 6);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y + 30, 58, 24);
  });
};

/** Beat 4: the warehouse aisle in one-point perspective - racking both sides, high-bay lamps, lane lines. */
const warehouse: Painter = (ctx) => {
  wall(ctx, "#121416", "#1d2023", "#141513");
  const vx = 700;
  const vy = 300;
  const random = seeded(9);
  // Far to near, so the near bays are painted over the far ones.
  for (let depth = 9; depth >= 0; depth -= 1) {
    const s = 1 / (1 + depth * 0.55);
    const fade = 0.35 + 0.65 * s;
    for (const side of [-1, 1]) {
      const inner = vx + side * 190 * s;
      const outer = vx + side * 760 * s;
      const top = vy - 330 * s;
      const floor = vy + 250 * s;
      const left = Math.min(inner, outer);
      const width = Math.abs(outer - inner);
      for (let level = 0; level < 4; level += 1) {
        const y = top + ((floor - top) * level) / 4;
        const shelf = (floor - top) / 4;
        // Pallets of cartons and wrapped loads on each beam.
        for (let bay = 0; bay < 3; bay += 1) {
          if (random() < 0.18) continue;
          const kraft = random() > 0.3;
          const shade = Math.round((kraft ? 150 : 170) * fade);
          ctx.fillStyle = kraft
            ? `rgb(${shade},${Math.round(shade * 0.78)},${Math.round(shade * 0.52)})`
            : `rgb(${shade},${shade},${Math.round(shade * 1.05)})`;
          const bw = (width / 3) * 0.82;
          const bh = shelf * (0.5 + random() * 0.32);
          ctx.fillRect(left + (bay * width) / 3 + bw * 0.1, y + shelf - bh - 4 * s, bw, bh);
        }
        ctx.fillStyle = `rgba(214,104,30,${fade})`;
        ctx.fillRect(left, y + shelf - 5 * s, width, 9 * s);
      }
      ctx.fillStyle = `rgba(52,82,120,${fade})`;
      for (const x of [inner, (inner + outer) / 2, outer])
        ctx.fillRect(x - 5 * s, top, 10 * s, floor - top);
    }
    // A high-bay lamp over the aisle at this depth.
    const lampY = vy - 360 * s;
    glow(ctx, vx, lampY, 130 * s, "#fff1cf", 0.8);
    shaft(ctx, vx, lampY, 150 * s, 560 * s, "rgba(255,238,200,0.5)", 0.1);
  }
  // The floor and its lane lines running to the vanishing point.
  ctx.strokeStyle = "rgba(226,179,35,0.75)";
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(vx + side * 16, vy + 16);
    ctx.lineTo(vx + side * 340, H);
    ctx.stroke();
  }
  glow(ctx, vx, vy, 260, "#c8dcff", 0.2);
};

/** Beat 5: the yard at dusk, seen from the dock - sky, sheds with a lit door or two, lamp posts, a parked trailer. */
const yardAtDusk: Painter = (ctx) => {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#131a2c");
  sky.addColorStop(0.42, "#3a3654");
  sky.addColorStop(0.6, "#c7674a");
  sky.addColorStop(0.7, "#f0a05a");
  sky.addColorStop(0.74, "#2a2422");
  sky.addColorStop(1, "#131312");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  glow(ctx, 420, 500, 520, "#ffb060", 0.5);
  // Long thin clouds catching the last light.
  for (const [x, y, w] of [
    [160, 250, 520],
    [640, 190, 420],
    [820, 330, 380],
  ] as const) {
    const cloud = ctx.createLinearGradient(x, 0, x + w, 0);
    cloud.addColorStop(0, "rgba(255,170,120,0)");
    cloud.addColorStop(0.5, "rgba(255,170,120,0.35)");
    cloud.addColorStop(1, "rgba(255,170,120,0)");
    ctx.fillStyle = cloud;
    ctx.fillRect(x, y, w, 10);
  }
  // Sheds along the horizon, some with a dock door lit from inside.
  const random = seeded(13);
  let x = -20;
  while (x < W) {
    const width = 150 + random() * 190;
    const height = 70 + random() * 90;
    ctx.fillStyle = "#17171a";
    ctx.fillRect(x, 520 - height, width, height + 20);
    ctx.beginPath();
    ctx.moveTo(x, 520 - height);
    ctx.lineTo(x + width / 2, 520 - height - 22);
    ctx.lineTo(x + width, 520 - height);
    ctx.fill();
    for (let door = 0; door < 3; door += 1) {
      if (random() > 0.45) continue;
      const dx = x + 20 + door * (width / 3);
      ctx.fillStyle = "#ffd596";
      ctx.fillRect(dx, 470, 30, 40);
      glow(ctx, dx + 15, 490, 60, "#ffcf8a", 0.5);
    }
    x += width + 8;
  }
  // A parked trailer, and the yard's lamp posts.
  ctx.fillStyle = "#101012";
  ctx.fillRect(150, 478, 250, 56);
  ctx.fillRect(400, 500, 46, 34);
  for (const px of [90, 560, 880, 1190]) {
    ctx.fillStyle = "#0d0d0f";
    ctx.fillRect(px - 3, 250, 6, 290);
    ctx.fillRect(px - 3, 250, 46, 6);
    glow(ctx, px + 40, 262, 90, "#ffe0a8", 0.95);
    shaft(ctx, px + 40, 262, 150, 300, "rgba(255,216,150,0.55)", 0.22);
  }
  // Wet asphalt taking the sky's last colour.
  const ground = ctx.createLinearGradient(0, 530, 0, H);
  ground.addColorStop(0, "rgba(240,150,90,0.22)");
  ground.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 530, W, H - 530);
};

const PAINTERS: readonly Painter[] = [designDesk, office, printFloor, warehouse, yardAtDusk];

/**
 * Paints backdrop `index` (0 to 4): the place, then the long lens's softness, then the fall to the stage's own dark
 * at the foot (where the set's floor takes over) and on the copy's side.
 */
export function paintBackdrop(canvas: HTMLCanvasElement, index: number, ink: string): void {
  const ctx = canvas.getContext("2d");
  const paint = PAINTERS[index];
  if (!ctx || !paint) return;
  const sharp = document.createElement("canvas");
  sharp.width = W;
  sharp.height = H;
  const draft = sharp.getContext("2d");
  if (!draft) return;
  paint(draft, ink);
  ctx.filter = "blur(5px)";
  ctx.drawImage(sharp, 0, 0, canvas.width, canvas.height);
  ctx.filter = "none";
  gradeBackdrop(ctx);
}

/** The same fall-off for a supplied photograph: a darker foot and a quieter left, so it sits behind the lit object. */
export function gradeBackdrop(ctx: CanvasRenderingContext2D): void {
  const { width, height } = ctx.canvas;
  const foot = ctx.createLinearGradient(0, height * 0.62, 0, height);
  foot.addColorStop(0, "rgba(26,27,24,0)");
  foot.addColorStop(1, MATERIALS.stage);
  ctx.fillStyle = foot;
  ctx.fillRect(0, 0, width, height);
  const edge = ctx.createRadialGradient(
    width * 0.56,
    height * 0.45,
    height * 0.35,
    width * 0.56,
    height * 0.45,
    width * 0.72,
  );
  edge.addColorStop(0, "rgba(26,27,24,0)");
  edge.addColorStop(1, "rgba(26,27,24,0.92)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, width, height);
}
