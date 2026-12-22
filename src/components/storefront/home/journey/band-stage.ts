import gsap from "gsap";

import { CUP_AXIS, FLAT, mountBand, type BandPose, type BandScene } from "./band-scene";
import { CUP_PICTURE, layoutFor, type Box, type CupPose, type FlatArea } from "./layout";

/**
 * Directs the print band and the cup it comes off over the opening screen and the design stage; both stay with that
 * desk when the camera leaves it. The journey's timeline moves the figures of `show`; `render` works out from them, and
 * from the window's size (layout.ts), where the cup stands and where its template comes to stand beside it. The pointer
 * turns the cup a little on the opening screen, and lets go again smoothly.
 */

export interface Show {
  /** Where the cup is: 0 the opening screen's place, 1 the design stage's, 2 its place beside the flat piece. */
  stand: number;
  turn: number;
  open: number;
  place: number;
  check: number;
  dims: number;
}

const FIRST_SPIN = -0.35;
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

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
}: {
  stage: HTMLElement;
  cup: HTMLElement;
  canvas: HTMLCanvasElement;
  dims: SVGSVGElement | null;
  flatArea: FlatArea | null;
}): BandStage {
  const show: Show = { stand: 0, turn: -0.25, open: 0, place: 0, check: 0, dims: 0 };
  let scene: BandScene | null = null;
  let look = { ink: "", text: "" };
  let lost = false;
  /** What runs on the clock, not on the scroll: the cup turning into place on arrival, the new colour going round. */
  const clock = { spin: FIRST_SPIN, wipe: 1 };
  const hand = { x: 0, toX: 0 };
  let at = layoutFor(1, 1);

  const measure = () => {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    at = layoutFor(width, height);
    scene?.resize(width, height, Math.min(1.75, Math.max(1, window.devicePixelRatio || 1)));
  };

  const cupNow = (): CupPose => {
    const [from, to, share] =
      show.stand <= 1 ? [at.hero, at.design, show.stand] : [at.design, at.flat, show.stand - 1];
    return {
      x: mix(from.x, to.x, share),
      y: mix(from.y, to.y, share),
      height: mix(from.height, to.height, share),
    };
  };

  const poseNow = (): BandPose => {
    const stands = cupNow();
    const across = at.sheet.right - at.sheet.left;
    const grown = across / FLAT.width;
    return {
      cupX: stands.x + (CUP_AXIS - 0.5) * stands.height * CUP_PICTURE.aspect,
      cupY: stands.y,
      cupHeight: stands.height,
      turn: show.turn + (clock.spin + hand.x * 0.022) * (1 - gsap.utils.clamp(0, 1, show.open * 5)),
      open: show.open,
      place: show.place,
      x: (at.sheet.left + at.sheet.right) / 2,
      y: at.sheet.bottom + FLAT.bottom * grown,
      width: across,
      // It turns a little on its way and stands square to the lens, so what its lines measure is its own size.
      lean: 0,
      swing: -0.32 * Math.sin(Math.PI * Math.min(1, show.place)),
      tilt: 0,
      floor: at.floor,
      check: show.check,
      wipe: clock.wipe,
      opacity: 1,
    };
  };

  const [across, upright] = dims
    ? (["across", "upright"] as const).map((name) => ({
        line: dims.querySelector<SVGPathElement>(`[data-dim="${name}"]`),
        text: dims.querySelector<SVGTextElement>(`[data-dim-text="${name}"]`),
      }))
    : [];

  /** The piece's width and height as a drawing gives them: a fine line, a tick every centimetre, the figure. */
  const drawDims = () => {
    if (!dims || !across?.line || !upright?.line) return;
    const grown = gsap.utils.clamp(0, 1, show.dims);
    dims.style.opacity = String(grown);
    if (grown <= 0) return;
    const { sheet } = at;
    const over: Box = at.dims.across;
    const beside: Box = at.dims.upright;
    const y = over.bottom - 5;
    const x = beside.left + 5;
    const wide = (sheet.right - sheet.left) * grown;
    // What is measured is the print area; the piece goes on under it by the strip a press leaves bare.
    const high = flatArea
      ? ((sheet.right - sheet.left) * flatArea.heightMm) / flatArea.widthMm
      : sheet.bottom - sheet.top;
    const foot = sheet.top + high;
    const tall = high * grown;
    const from = (sheet.left + sheet.right - wide) / 2;
    let path = `M${from} ${y}h${wide}M${from} ${y - 5}v10M${from + wide} ${y - 5}v10`;
    let rise = `M${x} ${foot}v${-tall}M${x - 5} ${foot}h10M${x - 5} ${foot - tall}h10`;
    if (flatArea) {
      const cm = ((sheet.right - sheet.left) / flatArea.widthMm) * 10;
      for (let d = cm; d < wide; d += cm) path += `M${from + d} ${y}v-3`;
      const up = (high / flatArea.heightMm) * 10;
      for (let d = up; d < tall; d += up) rise += `M${x} ${foot - d}h3`;
    }
    across.line.setAttribute("d", path);
    // A height without its figure says nothing.
    upright.line.setAttribute("d", flatArea ? rise : "");
    across.text?.setAttribute("x", String((sheet.left + sheet.right) / 2));
    across.text?.setAttribute("y", String(y - 11));
    // Read along its line, as a drawing has it.
    const middle = `${x + 17} ${(sheet.top + foot) / 2}`;
    upright.text?.setAttribute("transform", `translate(${middle}) rotate(-90)`);
  };

  const render = () => {
    const { hero } = at;
    const { x, y, height } = cupNow();
    cup.style.transform = `translate3d(${(x - hero.x).toFixed(2)}px, ${(y - hero.y).toFixed(2)}px, 0) scale(${(height / hero.height).toFixed(5)})`;
    if (scene && !lost) scene.draw(poseNow());
    drawDims();
  };

  // ---- the pointer: followed a little late, only while the cup stands on the opening screen
  const follow = () => {
    const dx = hand.toX - hand.x;
    if (Math.abs(dx) < 0.002) {
      gsap.ticker.remove(follow);
      return;
    }
    hand.x += dx * 0.07;
    render();
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === "touch" || !scene || show.stand > 0) return;
    hand.toX = (event.clientX / window.innerWidth) * 2 - 1;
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
    render();
  });
  watcher.observe(stage);
  measure();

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
        gsap.to(clock, { spin: 0, duration: 1.6, ease: "power3.out", onUpdate: render });
      }
      render();
      return true;
    },
    setLook(ink, text) {
      const recoloured = look.ink !== "" && ink !== look.ink;
      look = { ink, text };
      if (!scene || !ink) return;
      scene.setArt(ink, text, recoloured);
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
    },
  };
}
