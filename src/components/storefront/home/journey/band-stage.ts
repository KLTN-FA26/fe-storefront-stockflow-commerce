import gsap from "gsap";

import { CUP_AXIS, FLAT, mountBand, type BandPose, type BandScene } from "./band-scene";
import { CUP_PICTURE, type CupPose, layoutFor } from "./layout";

/**
 * Directs the print band and the cup it comes off over the opening screen and the design stage; both stay with that
 * desk when the camera leaves it. The journey's timeline moves the figures of `show`; `render` works out from them, and
 * from the window's size (layout.ts), where the cup stands and where its template comes to hang beside it. The pointer
 * turns the cup a little on the opening screen, and lets go again smoothly.
 */

interface Show {
  /** Where the cup is: 0 the opening screen's place, 1 the design stage's, 2 its place beside the flat piece. */
  stand: number;
  turn: number;
  open: number;
  place: number;
}

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

export interface BandStage {
  show: Show;
  render(): void;
  setLook(ink: string, text: string): void;
  /** The blank cup's photograph is here: the sheet is set up over the cup that is drawn from it. */
  mount(photo: CanvasImageSource): void;
  /** Whether it is there and carries the print. */
  stands(): boolean;
  dispose(): void;
}

export function createBandStage({
  stage,
  cup,
  canvas,
}: {
  stage: HTMLElement;
  cup: HTMLElement;
  canvas: HTMLCanvasElement;
}): BandStage {
  const show: Show = { stand: 0, turn: -0.25, open: 0, place: 0 };
  let scene: BandScene | null = null;
  let look = { ink: "", text: "" };
  let asked = false;
  let lost = false;
  let gone = false;
  /** What runs on the clock, not on the scroll: the cup turning once it can, the new colour going round. */
  const clock = { spin: 0, wipe: 1 };
  const hand = { x: 0, toX: 0 };
  let at = layoutFor(1, 1);

  const measure = () => {
    const { clientWidth: width, clientHeight: height } = stage;
    if (!width || !height) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    at = layoutFor(width, height, rem);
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
      // It turns a little on its way and stands square to the lens.
      lean: 0,
      swing: -0.32 * Math.sin(Math.PI * Math.min(1, show.place)),
      tilt: 0,
      wipe: clock.wipe,
      opacity: 1,
    };
  };

  const render = () => {
    const { hero } = at;
    const { x, y, height } = cupNow();
    cup.style.transform = `translate3d(${(x - hero.x).toFixed(2)}px, ${(y - hero.y).toFixed(2)}px, 0) scale(${(height / hero.height).toFixed(5)})`;
    if (scene && !lost) scene.draw(poseNow());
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
      if (asked) return;
      asked = true;
      void mountBand(canvas, photo).then((made) => {
        if (gone || !made) return made?.dispose();
        scene = made;
        measure();
        if (look.ink) scene.setArt(look.ink, look.text, false);
        render();
        if (show.stand > 0) return;
        // From one of the two names on it round to the other: it begins as the cup under it stands there.
        gsap.fromTo(
          clock,
          { spin: -0.5 },
          { spin: 0, duration: 1.8, ease: "power2.inOut", onUpdate: render },
        );
      });
    },
    stands: () => scene !== null && !lost,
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
      gone = true;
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
