import gsap from "gsap";

import { FLAT, mountBand, type BandPose, type BandScene } from "./band-scene";
import type { FlatArea } from "./flat-template";

/**
 * Directs the print band and the cup it comes off over the opening screen, the design stage and the way to the
 * papers. The journey's timeline moves the figures of `show`; `render` works out from them, and from the window's
 * size, where the cup stands and how the sheet lies. The pointer adds a little of its own: it turns the cup on the
 * opening screen and tips the free sheet in its light, and lets go again smoothly.
 */

export interface Show {
  /** The cup's middle across the column and down the stage, and its size in the cup's unit (`CUP_MARKS`). */
  mx: number;
  my: number;
  size: number;
  turn: number;
  open: number;
  place: number;
  check: number;
  dims: number;
  /** 0 to 1: the lens swings down to the desk's top; the sheet it holds in frame rides the swing a little. */
  swing: number;
  /** 0 to 1: the sheet goes down onto the desk of the next stage. */
  desk: number;
  /** 0 to 1: it is drawn aside from there, off the quote underneath. */
  off: number;
  /** 0 to 1: the camera turns after it to the plant, and it comes down on the light table as the proof. */
  bench: number;
  /** 0 to 1: the proof in the plant's picture has taken over from it. */
  left: number;
}

/**
 * The free sheet at rest: where its left end stands across the column (over the cup's right side), its middle down
 * the stage, the most it takes of the column, and what it leaves free at the window's edge for its height's line.
 */
const REST = { left: 0.482, y: 0.465, width: 0.57, clear: 78 } as const;
/** How much larger the sheet looks for hanging nearer to the lens than the cup. */
const NEARER = 1.1;

/**
 * The proof on the plant's light table as a pose of the sheet, in shares of that picture: worked out so that the sheet
 * lands on the very corners the picture's own print is laid between (`PRINT_ZONES.proof`).
 */
const PROOF = { x: 0.2606, y: 0.4233, width: 0.4412, lean: 0.5039, swing: 0.8545, tilt: 0.1122 };

const FIRST_SPIN = -0.7;

export interface BandStage {
  show: Show;
  render(): void;
  setLook(ink: string, text: string): void;
  /** The cup's bare photograph is here: the sheet can be drawn over it. False without WebGL. */
  mount(photo: HTMLImageElement): boolean;
  dispose(): void;
}

export function createBandStage({
  stage,
  cup,
  canvas,
  dims,
  flatArea,
  bench,
  start,
}: {
  stage: HTMLElement;
  cup: HTMLElement;
  canvas: HTMLCanvasElement;
  dims: SVGSVGElement | null;
  flatArea: FlatArea | null;
  /** The plant's picture, which the sheet lands on wherever the timeline has moved it to. */
  bench: HTMLElement | null;
  start: { x: number; y: number; size: number };
}): BandStage {
  const show: Show = {
    mx: start.x, my: start.y, size: start.size, turn: -0.25,
    open: 0, place: 0, check: 0, dims: 0, swing: 0, desk: 0, off: 0, bench: 0, left: 0,
  }; // prettier-ignore
  let scene: BandScene | null = null;
  let look = { ink: "", text: "" };
  let lost = false;
  let painted = true;
  /** What runs on the clock, not on the scroll: the cup turning into place on arrival, the new colour going round. */
  const clock = { spin: FIRST_SPIN, wipe: 1 };
  const hand = { x: 0, y: 0, toX: 0, toY: 0 };
  const box = { width: 0, height: 0, column: 0, unit: 0, frame: 0 };

  const measure = () => {
    box.width = stage.clientWidth;
    box.height = stage.clientHeight;
    // The same figures the stylesheet lays the column and the cup out with (journey.module.css).
    box.column = Math.min(window.innerWidth, Math.max(1360, box.height * 1.9));
    box.unit = Math.min(box.height * 1.25, box.column * 0.55);
    box.frame = Math.max(box.width, (box.height * 16) / 9);
    scene?.resize(box.width, box.height, Math.min(1.75, Math.max(1, window.devicePixelRatio || 1)));
  };

  const poseNow = (): BandPose => {
    const { column, unit, frame } = box;
    const free = Math.min(1, show.place);
    const across = (mx: number) => box.width / 2 + (mx - 0.5) * column;
    const left = across(REST.left);
    const seen = Math.min(REST.width * column, box.width - REST.clear - left);
    const width = seen / NEARER;
    const ride = Math.sin(Math.PI * show.swing);
    // On the desk of the papers: over the sheet photographed there, in that picture's lean.
    const down = { x: box.width / 2 + frame * 0.125, y: box.height * 0.53, width: frame * 0.47 };
    const pose: BandPose = {
      cupX: across(show.mx),
      cupY: show.my * box.height,
      cupHeight: unit * show.size,
      turn: show.turn + (clock.spin + hand.x * 0.075) * (1 - gsap.utils.clamp(0, 1, show.open * 5)),
      open: show.open,
      place: show.place,
      x: gsap.utils.interpolate(left + seen / 2, down.x, show.desk) + show.off * box.width * 0.72,
      y:
        gsap.utils.interpolate(REST.y * box.height, down.y, show.desk) -
        show.off * box.height * 0.34 -
        ride * box.height * 0.045,
      width: gsap.utils.interpolate(width, down.width, show.desk) * (1 + show.off * 0.12),
      lean: free * (0.1 + hand.y * 0.09 * (1 - show.desk)) + show.desk * 0.3 + ride * 0.16,
      swing: free * (-0.1 + hand.x * 0.16) * (1 - show.desk),
      tilt: show.desk * 0.05 - show.off * 0.5,
      check: show.check,
      lying: show.desk * (1 - show.off),
      wipe: clock.wipe,
      near: 1.5 * (1 - show.bench),
      marks: 1 - gsap.utils.clamp(0, 1, show.bench * 2.5),
      opacity: show.off >= 1 && show.bench <= 0 ? 0 : 1 - show.left,
    };
    if (show.bench > 0 && bench) {
      const scale = Number(gsap.getProperty(bench, "scaleX")) || 1;
      const to = (value: number, goal: number) => value + (goal - value) * show.bench;
      pose.x = to(pose.x, box.width / 2 + (PROOF.x - 0.5) * frame * scale);
      pose.y = to(pose.y, box.height / 2 + ((PROOF.y - 0.5) * frame * scale * 9) / 16);
      pose.width = to(pose.width, PROOF.width * frame * scale);
      pose.lean = to(pose.lean, PROOF.lean);
      pose.swing = to(pose.swing, PROOF.swing);
      pose.tilt = to(pose.tilt, PROOF.tilt);
      pose.lying = to(pose.lying, 1);
    }
    return pose;
  };

  const [across, upright] = dims
    ? (["across", "upright"] as const).map((name) => ({
        line: dims.querySelector<SVGPathElement>(`[data-dim="${name}"]`),
        text: dims.querySelector<SVGTextElement>(`[data-dim-text="${name}"]`),
      }))
    : [];

  /** The piece's width and height as a drawing gives them: a fine line, a tick every centimetre, the figure. */
  const drawDims = (pose: BandPose) => {
    if (!dims || !scene || !across?.line || !upright?.line) return;
    const seen = show.dims * (1 - gsap.utils.clamp(0, 1, show.swing * 7));
    dims.style.opacity = String(seen);
    if (seen <= 0) return;
    const at = (x: number, y: number) => scene!.onStage(pose, x, y);
    const half = FLAT.width / 2;
    const px = FLAT.width / pose.width;
    const gap = 26 * px;
    const tick = 7 * px;
    const grown = gsap.utils.clamp(0, 1, show.dims);
    const to = (x: number, y: number) =>
      at(x, y)
        .map((v) => v.toFixed(1))
        .join(" ");
    const segment = (x1: number, y1: number, x2: number, y2: number) =>
      `M${to(x1, y1)}L${to(x2, y2)}`;
    const low = FLAT.bottom - gap;
    let path = segment(-half * grown, low, half * grown, low);
    path += segment(-half * grown, low - tick, -half * grown, low + tick);
    path += segment(half * grown, low - tick, half * grown, low + tick);
    const side = half + gap * 0.9;
    const tall = FLAT.top - FLAT.bottom;
    const head = FLAT.bottom + tall * grown;
    let rise = segment(side, FLAT.bottom, side, head);
    rise += segment(side - tick, FLAT.bottom, side + tick, FLAT.bottom);
    rise += segment(side - tick, head, side + tick, head);
    if (flatArea) {
      const mm = FLAT.width / flatArea.widthMm;
      for (let x = 10 * mm; x < FLAT.width * grown; x += 10 * mm)
        path += segment(x - half * grown, low, x - half * grown, low + tick * 0.55);
      const up = tall / flatArea.heightMm;
      for (let y = 10 * up; y < tall * grown; y += 10 * up)
        rise += segment(side, FLAT.bottom + y, side - tick * 0.55, FLAT.bottom + y);
    }
    across.line.setAttribute("d", path);
    upright.line.setAttribute("d", rise);
    const place = (text: SVGTextElement | null | undefined, x: number, y: number) => {
      const [left, top] = at(x, y);
      text?.setAttribute("x", left.toFixed(1));
      text?.setAttribute("y", top.toFixed(1));
    };
    place(across.text, 0, low - 22 * px);
    place(upright.text, side + 20 * px, (FLAT.top + FLAT.bottom) / 2);
    // Read along its line, as a drawing has it; and so it fits beside the piece in a narrow window.
    upright.text?.setAttribute(
      "transform",
      `rotate(-90 ${upright.text.getAttribute("x")} ${upright.text.getAttribute("y")})`,
    );
  };

  const render = () => {
    if (!box.width) measure();
    const pose = poseNow();
    cup.style.setProperty("--mx", String(show.mx));
    cup.style.setProperty("--my", String(show.my));
    cup.style.transform = `translate(-50%, -50%) scale(${show.size})`;
    const seen = Boolean(scene) && !lost && pose.opacity > 0;
    // Past the papers' first lines the sheet is gone: nothing to clear or draw again.
    if (!seen && !painted) return;
    if (scene && !lost) scene.draw(pose);
    drawDims(pose);
    painted = seen;
  };

  // ---- the pointer: followed a little late, only while the cup or its sheet is on
  const follow = () => {
    const dx = hand.toX - hand.x;
    const dy = hand.toY - hand.y;
    if (Math.abs(dx) + Math.abs(dy) < 0.002) {
      gsap.ticker.remove(follow);
      return;
    }
    hand.x += dx * 0.07;
    hand.y += dy * 0.07;
    render();
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !scene || show.off >= 1) return;
    hand.toX = (event.clientX / window.innerWidth) * 2 - 1;
    hand.toY = (event.clientY / window.innerHeight) * 2 - 1;
    gsap.ticker.add(follow);
  };
  stage.addEventListener("pointermove", onPointer);
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
  };
  canvas.addEventListener("webglcontextlost", onLost);
  const watcher = new ResizeObserver(() => {
    measure();
    painted = true;
    render();
  });
  watcher.observe(stage);

  return {
    show,
    render,
    mount(photo) {
      if (!scene) {
        scene = mountBand(canvas, photo);
        if (!scene) return false;
        measure();
        if (look.ink) scene.setArt(look.ink, look.text, false);
        // The cup turns its name to the front as it arrives.
        gsap.to(clock, { spin: 0, duration: 2, ease: "power3.out", onUpdate: render });
      }
      painted = true;
      render();
      return true;
    },
    setLook(ink, text) {
      const recoloured = look.ink !== "" && ink !== look.ink;
      look = { ink, text };
      if (!scene || !ink) return;
      scene.setArt(ink, text, recoloured);
      painted = true;
      if (recoloured) {
        // Another colour is printed round the band; a letter typed is simply there.
        gsap.fromTo(
          clock,
          { wipe: 0 },
          { wipe: 1, duration: 0.9, ease: "power2.inOut", overwrite: "auto", onUpdate: render },
        );
      }
      render();
    },
    dispose() {
      gsap.ticker.remove(follow);
      gsap.killTweensOf(clock);
      stage.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("webglcontextlost", onLost);
      watcher.disconnect();
      scene?.dispose();
      scene = null;
      cup.style.transform = "";
      cup.style.removeProperty("--mx");
      cup.style.removeProperty("--my");
    },
  };
}
