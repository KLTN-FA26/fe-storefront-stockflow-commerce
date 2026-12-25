import { BRAND } from "@/constants/brand";

import { atRest } from "./idle";
import { DOCK, STAGE_KEEP } from "./layout";
import type { Parts } from "./parts";
import type { TruckScene, TruckState } from "./truck-scene";
import { TRUCK_STILL } from "./truck-still";

const MODEL = "/landing/3d/truck.glb";
/** Down the dock's photograph: the horizon the truck's scene is set on, and where its wheels meet the yard. */
const HORIZON = 0.47;
const WHEELS = 0.73;
/** Across it: the middle of the truck. */
const ACROSS = 0.585;

/**
 * The truck at the dock: its model once that is here, till then and without it the picture of the same. One never takes
 * the other's place while somebody looks.
 */
export function mountTruck(
  { host, stage, dock, rail, truckLayer: layer, truckSlot: slot, truckStill: still }: Parts,
  { ink, calm, came }: { ink: () => string; calm: () => boolean; came: () => void },
) {
  const state: TruckState = { eye: { x: 0, y: 1.45, z: 0, pitch: 0 }, away: 0, back: 1 };
  let scene: TruckScene | null = null;
  let asked = false;
  let disposed = false;
  const gone = () => disposed;
  /** Down the dock's picture: the middle of what is seen of it. */
  let middle = 0.5;

  const place = () => {
    const frame = dock.querySelector<HTMLElement>("[data-frame]");
    if (!frame?.offsetHeight) return;
    // A wide and low window sees less of the dock's height: where the wheels would come down to the rail, the truck
    // stands as much further back as keeps them clear of it.
    const top = frame.offsetTop - frame.offsetHeight / 2;
    middle = (stage.clientHeight / 2 - top) / frame.offsetHeight;
    const floor = (rail.offsetTop - STAGE_KEEP - top) / frame.offsetHeight;
    state.back = Math.min(1.45, Math.max(1, (WHEELS - HORIZON) / (floor - HORIZON)));
    scene?.set(state);
    // Standing back is going smaller towards the horizon.
    still.style.scale = String(1 / state.back);
    const { width, height, left, top: above, share } = TRUCK_STILL;
    const tall = (share * height * 16) / 9 / width;
    still.style.transformOrigin = `${((ACROSS - left) / share) * 100}% ${((HORIZON - above) / tall) * 100}%`;
  };

  /** The model's canvas was taken away: the picture stands there again. */
  const lost = () => {
    scene?.dispose();
    scene = null;
    delete slot.dataset.ready;
  };

  return {
    place,
    /** Its model or its picture can be shown. */
    stands: () => scene !== null || still.complete,
    ask() {
      if (asked) return;
      asked = true;
      // Its code alone keeps the page for longer than a frame: that too comes while nothing moves.
      void atRest(calm, gone)
        .then((waited) => (waited ? import("./truck-scene") : null))
        .then((module) =>
          module?.mountTruckScene({
            slot,
            model: MODEL,
            yard: DOCK,
            logo: BRAND.logoSrc,
            lettering: {
              wordmark: BRAND.wordmark,
              fontFamily: getComputedStyle(host).fontFamily,
            },
            ink: ink(),
            still: calm,
            gone,
            lost,
          }),
        )
        .then((made) => {
          if (!made || disposed) return made?.dispose();
          scene = made;
          // Another may have been picked while it was put together.
          scene.setInk(ink());
          place();
          scene.set(state);
          came();
        })
        // Without the model its picture stands there.
        .catch(() => undefined);
    },
    setInk: (next: string) => scene?.setInk(next),
    show(
      {
        seen,
        close,
        x,
        y,
        eye,
      }: { seen: number; close: number; x: number; y: number } & Pick<TruckState, "eye">,
      /** How far it has driven off, how much closer the camera has crept up, and whether it lies ready unseen. */
      { away, crept, early }: { away: number; crept: number; early: boolean },
    ) {
      state.eye = eye;
      state.away = away;
      layer.style.visibility = early ? "visible" : seen > 0 ? "" : "hidden";
      // As much of it as of the yard, which the film mixes as light, not as the browser does (film.ts).
      layer.style.opacity = early ? "0.001" : seen < 1 ? String(seen ** (1 / 2.2)) : "";
      // It stands in the dock's picture and is drawn as close as that.
      const near = close > 1.0001;
      layer.style.transform = `scale(${near ? close : crept})`;
      layer.style.transformOrigin = near ? `${x * 100}% ${y * 100}%` : `50% ${middle * 100}%`;
      if (seen > 0) scene?.set(state);
      else if (scene) slot.dataset.ready = "";
      // The picture that stands in for it leaves the same way.
      still.style.transform = away ? `translateX(${-150 * away ** 2}%)` : "";
    },
    dispose() {
      disposed = true;
      scene?.dispose();
      for (const name of ["visibility", "opacity", "transform", "transform-origin"])
        layer.style.removeProperty(name);
    },
  };
}
