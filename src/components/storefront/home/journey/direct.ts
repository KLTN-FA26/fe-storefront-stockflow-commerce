import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { BRAND } from "@/constants/brand";

import { LANDING_ASSETS } from "../data/landing-assets";
import type { BandStage } from "./band-stage";
import { downPage, PAPERS, QUOTE_LINES, SHOTS, type Shot } from "./papers";
import { shelf } from "../shelf";
import { gate } from "./gate";
import { createPlayer, type Moment } from "./player";
import { dockSeen, mountProjection, overYard, WHITE } from "./projection";
import {
  during,
  eased,
  FILM_LENGTH,
  JOURNEY_SPAN,
  NOTCH,
  placeAt,
  speedAt,
  stepAt,
  wordsOf,
  type Place,
  PLACES,
  STOPS,
} from "./reel";
import { EDGE_OFFSET, mountTravel, type Travel } from "./travel";
import type { TruckScene, TruckState } from "./truck-scene";
import { TRUCK_STILL } from "./truck-still";

const TRUCK_MODEL_SRC = "/landing/3d/truck.glb";
/** Down the dock's photograph: the horizon the truck's scene is set on, and where its wheels meet the yard. */
const TRUCK_HORIZON = 0.47;
/** Across it: the middle of the truck. */
const TRUCK_ACROSS = 0.585;
const TRUCK_WHEELS = 0.73;

/** How much closer the camera creeps to what stands at a place while the page goes through it. */
const CREEP = 0.02;

/** How long before the camera is down the products begin to show, in seconds. */
const GOODS = 1.2;

/** The lens's position as the style properties the stylesheet builds the picture's transform from. */
const lensAt = (to: Shot) => ({
  "--fx": to.fx,
  "--fy": to.fy,
  "--s": to.s,
  "--cx": to.cx,
  "--cy": to.cy,
  "--soft": to.soft,
});

export interface Direction {
  setInk(ink: string): void;
  print(ink: string, name: string): void;
  dispose(): void;
}

/**
 * Directs the journey: one timeline in seconds of film holds what every place does - its words, the band coming off
 * the cup, the papers laid on the desk, the truck - and the player (player.ts) sets it to where the scroll is.
 * Null when the browser cannot draw the film; the page then stays as served, every screen complete and stacked.
 */
export function directJourney(
  host: HTMLElement,
  {
    band,
    ink,
    failed,
  }: {
    band: BandStage;
    ink: () => string;
    /** The film cannot be shown after all: the page goes back to its stacked screens. */
    failed: () => void;
  },
): Direction | null {
  const one = <T extends Element = HTMLElement>(selector: string) =>
    host.querySelector<T & HTMLElement>(selector)!;
  const all = (root: ParentNode, selector: string) =>
    Array.from(root.querySelectorAll<HTMLElement>(selector));
  const hero = one('[data-scene="hero"]');
  const desk = one('[data-scene="design"]');
  const deskTop = desk.querySelector<HTMLElement>("[data-frame]")!;
  const deskShade = desk.querySelector<HTMLElement>("[data-shade]")!;
  const deskWords = desk.querySelector<HTMLElement>("[data-copy]")!;
  const paper = one('[data-scene="papers"]');
  const paperTop = paper.querySelector<HTMLElement>("[data-frame]")!;
  const dock = one('[data-scene="truck"]');
  const screen = one("[data-film]");
  const cupLayer = one("[data-cup-layer]");
  const sheet = one("[data-sheet]");
  const dims = one<SVGSVGElement>("[data-dims]");
  const truckLayer = one("[data-truck-layer]");
  const photo = one<HTMLImageElement>("[data-truck]") as unknown as HTMLImageElement;
  const slot = one("[data-truck-slot]");
  const goods = one('[data-scene="shelf"]');
  const veil = one("[data-veil]");
  const rail = one("[data-rail]");
  const fill = one("[data-rail-fill]");
  const stage = host.firstElementChild as HTMLElement;

  let gone = false;
  let film: ReturnType<typeof mountProjection> = null;
  const player = createPlayer({
    scrolled: () =>
      ((gate.at ?? window.scrollY) - window.scrollY - host.getBoundingClientRect().top + header()) /
      NOTCH,
    led: () => gate.at !== null,
    seen: () => {
      const box = host.getBoundingClientRect();
      return box.bottom > header() && box.top < window.innerHeight;
    },
    loaded: (place) =>
      (film?.loaded(place) ?? false) &&
      (PLACES[place]!.id !== "shelf" || shelf.stands()) &&
      (PLACES[place]!.id !== "dock" || scene !== null || photo.complete),
    show: (moment) => show(moment),
  });
  film = mountProjection({
    canvas: one<HTMLCanvasElement>("[data-film-canvas]") as unknown as HTMLCanvasElement,
    stage,
    calm: player.calm,
    failed: () => !gone && failed(),
  });
  if (!film) return null;
  const projection = film;

  let headerHeight = 0;
  const header = () => headerHeight;
  const begins = () => host.getBoundingClientRect().top + window.scrollY - header();
  const measure = () => {
    headerHeight = parseFloat(getComputedStyle(host).getPropertyValue("--header-h")) || 0;
    host.style.setProperty("--view-w", `${document.documentElement.clientWidth}px`);
  };
  host.dataset.live = "true";
  delete host.dataset.opening;
  host.style.setProperty("--span", String(JOURNEY_SPAN));
  measure();

  // ---- the first leg: along the counter to the design desk
  const leg = { done: 0 };
  /** How fast the film goes, in seconds of it a second. */
  let speed = 0;
  const optics = one<HTMLCanvasElement>("[data-optics]") as unknown as HTMLCanvasElement;
  let travel: Travel | null = null;
  const drawTravel = () => {
    const p = leg.done;
    optics.style.visibility = travel && p > 0 && p < 1 ? "visible" : "hidden";
    if (!travel || p <= 0 || p >= 1) return;
    travel.draw({ way: eased(p), shutter: (speedAt(p) / 1.9) * (1 / 40) * Math.min(1, speed) });
  };
  void mountTravel(optics, LANDING_ASSETS.P0.src, LANDING_ASSETS.P1.src, () => gone).then(
    (made) => {
      if (gone) return made?.dispose();
      travel = made;
    },
  );

  // ---- the truck, in three dimensions on the dock's photograph
  const truck: TruckState = { eye: { x: 0, y: 1.45, z: 0, pitch: 0 }, away: 0, lights: 1, back: 1 };
  let scene: TruckScene | null = null;
  let truckAsked = false;
  /** Down the dock's picture: the middle of what is seen of it. */
  let dockMiddle = 0.5;
  const placeTruck = () => {
    const frame = dock.querySelector<HTMLElement>("[data-frame]");
    if (!frame?.offsetHeight) return;
    // A wide and low window sees less of the dock's height: where the wheels would come down to the rail, the truck
    // stands as much further back as keeps them clear of it.
    const top = frame.offsetTop - frame.offsetHeight / 2;
    dockMiddle = (stage.clientHeight / 2 - top) / frame.offsetHeight;
    const floor = (rail.offsetTop - 30 - top) / frame.offsetHeight;
    truck.back = Math.min(
      1.45,
      Math.max(1, (TRUCK_WHEELS - TRUCK_HORIZON) / (floor - TRUCK_HORIZON)),
    );
    scene?.set(truck);
    // Standing back is going smaller towards the horizon.
    photo.style.scale = String(1 / truck.back);
    const { width, height, left, top: above, share } = TRUCK_STILL;
    const tall = (share * height * 16) / 9 / width;
    photo.style.transformOrigin = `${((TRUCK_ACROSS - left) / share) * 100}% ${((TRUCK_HORIZON - above) / tall) * 100}%`;
  };
  const askForTruck = () => {
    if (truckAsked) return;
    truckAsked = true;
    import("./truck-scene")
      .then((module) =>
        module.mountTruckScene({
          slot,
          model: TRUCK_MODEL_SRC,
          plate: LANDING_ASSETS.P5.src,
          logo: BRAND.logoSrc,
          wordmark: BRAND.wordmark,
          ink: ink(),
          fontFamily: getComputedStyle(host).fontFamily,
          still: () => gone || player.calm(),
        }),
      )
      .then((made) => {
        if (gone) return made.dispose();
        scene = made;
        placeTruck();
        scene.set(truck);
        last = -1;
      })
      // Without the model its picture stands there.
      .catch(() => undefined);
  };

  /** How far the lens still is over the ground the products stand on: 1 on its way there, 0 when it is down. */
  const over = { ground: 1 };
  /** The turn from the desk down to its top: how far it has gone. */
  const tiltDown = { at: 0 };
  /** Shares of the camera's way to a place, as a second of film and how long from there. */
  const share = (id: Place["id"], [from, to]: readonly [number, number]) => {
    const { from: sets, way } = placeAt(id);
    return [sets + way * from, way * (to - from)] as const;
  };
  const timeline = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
  const context = gsap.context(() => {
    const design = placeAt("design");
    const flat = placeAt("flat");
    const quote = placeAt("quote");
    const signed = placeAt("signed");
    const print = placeAt("print");

    // ---- words. A page may be left standing anywhere, so they only ever come and go as a whole: no headline is cut in
    // two and no figure is on its way to its value. The dark behind them goes with them.
    const fade = (parts: HTMLElement[], [at, duration]: readonly [number, number], to: 0 | 1) => {
      timeline.fromTo(
        parts,
        { opacity: 1 - to },
        { opacity: to, duration, ease: "sine.inOut", immediateRender: to === 1 },
        at,
      );
    };
    const words = (root: HTMLElement, place: Place["id"], next: Place["id"]) => {
      const dark = all(root, "[data-shade]");
      const copy = all(root, "[data-copy]");
      const [now, then] = [wordsOf(place), wordsOf(next)];
      // It is there before they are, and there as long as they are.
      fade(dark, share(place, [now.go[0], now.come[1]]), 1);
      fade(copy, share(place, now.come), 1);
      fade(copy, share(next, then.go), 0);
      fade(dark, share(next, [then.go[0], then.come[1]]), 0);
    };

    // ---- the opening screen: its words come in by themselves, in the stylesheet; the film only takes them away.
    // Where they stand is written down at once: read back later, on a page opened further down, it would be some
    // half-way moment of their coming in, and that is how they would stay.
    timeline.fromTo(
      all(hero, "[data-body]"),
      { opacity: 1, y: 0 },
      { opacity: 0, y: 0, duration: share("design", wordsOf("design").go)[1], ease: "sine.inOut" },
      share("design", wordsOf("design").go)[0],
    );
    timeline.fromTo(
      hero.querySelector("[data-plate]"),
      { scale: 1.03 },
      { scale: 1.15, duration: design.there, ease: "sine.inOut" },
      0,
    );
    timeline.to(leg, { done: 1, duration: design.there - design.from, ease: "none" }, design.from);
    // The cup goes along in frame, half a turn on the way, and is let fall back to its place at the desk.
    const { show: cup } = band;
    timeline.to(
      cup,
      { stand: 1, duration: design.there - design.from, ease: "sine.inOut" },
      design.from,
    );
    timeline.to(
      cup,
      { turn: 0.25, duration: design.there - design.from - 0.05, ease: "sine.inOut" },
      design.from + 0.05,
    );
    // The table's edge stays on the line the way here kept it on.
    gsap.set(all(desk, "[data-plate]"), { yPercent: -EDGE_OFFSET * 115, scale: 1.15 });
    // Its words leave with it. The desk itself is the opening screen's until the camera is there, and so is the dark in it.
    fade(all(desk, "[data-copy]"), share("design", wordsOf("design").come), 1);
    fade(all(desk, "[data-copy]"), share("quote", wordsOf("quote").go), 0);
    // ---- at the desk: the template the print was made from comes out from behind the cup to its right, still rolled,
    // and opens there, clear of it, while the cup makes a little room; its width and height are drawn. The page may be
    // left standing anywhere on the way, so no moment of it is a thing half done.
    const peel = flat.leaves;
    const along = flat.arrives - peel;
    timeline.to(cup, { stand: 2, duration: along * 0.9, ease: "sine.inOut" }, peel);
    // It is on its way before it opens, so that nothing ever shows on the cup's left, and beside the cup soon.
    timeline.to(cup, { place: 1, duration: along * 0.56, ease: "sine.inOut" }, peel);
    timeline.to(cup, { open: 0.38, duration: along * 0.27, ease: "power2.in" }, peel);
    timeline.to(cup, { open: 0.72, duration: along * 0.43, ease: "none" }, peel + along * 0.27);
    timeline.to(cup, { open: 1, duration: along * 0.2, ease: "sine.out" }, peel + along * 0.7);
    timeline.to(cup, { dims: 1, duration: along * 0.16, ease: "none" }, peel + along * 0.8);
    timeline.to(cup, { dims: 0, duration: 0.14, ease: "none" }, quote.leaves);

    // ---- second leg: the camera tilts down over the desk to its top. The cup and its template stay on that desk and go
    // out of the frame with it, before the papers are named.
    timeline.to(tiltDown, { at: 1, duration: quote.there - quote.from, ease: "none" }, quote.from);

    // ---- the papers: the lens goes down the quote, the contract is laid over it and signed
    const lens = one("[data-lens]");
    const tilt = one("[data-tilt]");
    const page = (id: (typeof PAPERS)[number]["id"]) => one(`[data-paper="${id}"]`);
    const move = (to: Shot, at: number, duration: number, ease = "sine.inOut") => {
      timeline.to(lens, { ...lensAt(to), duration, ease }, at);
      timeline.to(tilt, { "--tilt": to.tilt, duration, ease }, at);
    };
    const stroke = (from: HTMLElement, at: number) =>
      all(from, "[data-marked]").forEach((marked, row) => {
        timeline.fromTo(
          marked,
          { clipPath: "inset(-10% 100% -10% 0%)" },
          { clipPath: "inset(-10% 0% -10% 0%)", duration: 0.22, ease: "power1.inOut" },
          at + row * 0.2,
        );
      });
    gsap.set(lens, lensAt(SHOTS.arrive));
    gsap.set(tilt, { "--tilt": SHOTS.arrive.tilt });
    const quotePage = page("quote").firstElementChild!;
    gsap.set(page("signed"), { xPercent: 132, yPercent: 6, rotate: 7 });
    // The lens is still turning down when the desk comes into frame; then in to the quote's lines, down the page to
    // what is to pay, and the highlighter crosses the total.
    move(SHOTS.desk, quote.from + 0.3, quote.way - 0.6);
    move(SHOTS.quoteLines, quote.there - 0.3, 0.7);
    move(SHOTS.quoteTotal, quote.there + 0.5, 0.5);
    timeline.fromTo(
      quotePage,
      { "--ft": downPage(QUOTE_LINES[0]), "--fb": downPage(QUOTE_LINES[1]) },
      {
        "--ft": downPage(PAPERS[0]!.sharp[0]),
        "--fb": downPage(PAPERS[0]!.sharp[1]),
        duration: 0.5,
        ease: "sine.inOut",
      },
      quote.there + 0.5,
    );
    stroke(page("quote"), quote.there + 0.98);
    words(paper, "quote", "print");
    // Back a little while the contract's last page is laid over the quote; then in to the signatures.
    const lay = (from: HTMLElement, at: number, rotate: number) =>
      timeline.to(
        from,
        { xPercent: 0, yPercent: 0, rotate, duration: 0.62, ease: "power3.out" },
        at,
      );
    move(SHOTS.turn, signed.leaves, 0.4);
    lay(page("signed"), signed.leaves + 0.1, -0.7);
    move(SHOTS.signatures, signed.leaves + 0.48, 0.6);
    // The buyer signs with the code first, the seller after.
    all(page("signed"), "[data-pending]").forEach((cover, row) => {
      timeline.fromTo(
        cover,
        { opacity: 1 },
        { opacity: 0, duration: 0.12, ease: "none" },
        signed.leaves + 1.08 + row * 0.22,
      );
    });
    // ---- down into the white of the signed page until it is all there is; that white is the paper of a stack at the press
    move(SHOTS.white, print.from, print.way * WHITE.to, "sine.in");
    timeline.fromTo(
      paperTop,
      { opacity: 1 },
      {
        opacity: 0,
        duration: print.way * (WHITE.to - WHITE.from),
        ease: "none",
        immediateRender: false,
      },
      print.from + print.way * WHITE.from,
    );

    // ---- the places the film draws: their words over it
    words(one('[data-scene="print"]'), "print", "warehouse");
    words(one('[data-scene="warehouse"]'), "warehouse", "dock");

    // ---- the dock
    const shelfAt = placeAt("shelf");
    words(dock, "dock", "shelf");
    // ---- the truck drives out of the picture and the camera goes down to the ground it stood on, where the products
    // are; the lens has them in focus and lets the yard behind them go. The rail goes with the journey.
    timeline.fromTo(
      truck,
      { away: 0 },
      { away: 1, duration: 1.3, ease: "none", immediateRender: false },
      shelfAt.leaves + 0.1,
    );
    timeline.to(rail, { opacity: 0, duration: 0.35, ease: "power1.in" }, shelfAt.leaves);
    timeline.fromTo(
      goods.querySelector("[data-frame]"),
      { opacity: 0 },
      { opacity: 1, duration: 0.6, ease: "sine.inOut" },
      shelfAt.there - GOODS,
    );
    timeline.to(over, { ground: 0, duration: 1.1, ease: "power3.out" }, shelfAt.there - 0.9);
    fade(
      all(goods, "[data-shade]"),
      share("shelf", [wordsOf("shelf").go[0], wordsOf("shelf").come[1]]),
      1,
    );
    fade(all(goods, "[data-copy]"), share("shelf", wordsOf("shelf").come), 1);
    timeline.fromTo(
      rail,
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0, duration: 0.4 },
      design.there - 0.3,
    );
    timeline.set({}, {}, FILM_LENGTH);
  }, host);

  /** When each layer is on the screen, in seconds of film; everything else is not painted at all. */
  const handed = 0.1;
  const on: readonly (readonly [Element & ElementCSSInlineStyle, number, number])[] = [
    [hero, -1, placeAt("design").there + 0.02],
    [desk, share("design", wordsOf("design").come)[0], placeAt("quote").there],
    [cupLayer, -1, placeAt("quote").there],
    [sheet, -1, placeAt("quote").there],
    [dims, -1, placeAt("quote").there],
    // The papers and the film stand ready just outside the window while the camera is still at the desk, so the browser
    // has painted them before they are needed.
    [paper, placeAt("design").there, placeAt("print").there],
    [screen, placeAt("design").there, FILM_LENGTH + 1],
    [one('[data-scene="print"]'), placeAt("print").leaves, placeAt("warehouse").there],
    [one('[data-scene="warehouse"]'), placeAt("warehouse").leaves, placeAt("dock").there],
    [dock, placeAt("dock").leaves, placeAt("shelf").there],
    [goods, share("shelf", wordsOf("shelf").go)[0], FILM_LENGTH + 1],
  ];
  /** The moment each stage begins to be told, for the rail's line. */
  const steps = [1, 2, 3, 4, 5].map((step) => {
    let at = 0;
    while (at < FILM_LENGTH && stepAt(at) < step) at += 0.02;
    return at;
  });
  steps.push(placeAt("dock").arrives);

  /** How much closer the camera has crept to what stands at a place; the film's own rooms do it themselves. */
  const creep = (leans: readonly number[], id: (typeof PLACES)[number]["id"]) =>
    CREEP * leans[placeAt(id).index]!;
  /**
   * The desk, the papers and the truck are large pictures, and painting them for the first time takes the browser longer than a
   * frame: they are laid ready, unseen, as soon as nothing moves, not when the camera gets there.
   */
  let laid = false;
  let last = -1;
  let crept = "";
  let shade = "";
  const show = ({ now, rate, leans, veil: dark, hold }: Moment) => {
    speed = Math.abs(rate);
    if (hold !== null) {
      window.scrollTo({ top: begins() + hold * NOTCH, behavior: "instant" });
    }
    const deep = dark.toFixed(3);
    if (deep !== shade) veil.style.opacity = shade = deep;
    projection.show(now, leans, rate);
    const lean = leans.join();
    if (now === last && lean === crept) return;
    crept = lean;
    if (now !== last) timeline.time(now);
    last = now;
    for (const [layer, from, to] of on) {
      const early = laid && now < from && (layer === desk || layer === paper);
      const seen = early || (now >= from && now <= to) ? "visible" : "hidden";
      if (layer.style.visibility !== seen) layer.style.visibility = seen;
      // What lies ready over the opening screen is not in the pointer's way.
      if (layer === desk || layer === paper) layer.style.pointerEvents = early ? "none" : "";
    }
    // The page's own picture of the desk takes over from the identical frame the way there ends on.
    const taken = Math.min(1, Math.max(0, (now - placeAt("design").there + handed) / handed));
    deskTop.style.opacity = deskShade.style.opacity = String(Math.max(laid ? 0.001 : 0, taken));
    const down = eased(tiltDown.at);
    const nearer = 1 + (creep(leans, "design") + creep(leans, "flat")) * (1 - down);
    const lifted = `translate3d(0, ${-down * stage.clientHeight}px, 0)`;
    for (const layer of [deskTop, cupLayer, sheet, dims])
      layer.style.transform = `${lifted} scale(${nearer})`;
    deskWords.style.transform = lifted;
    paper.style.setProperty("--lap", String(Math.min(1, (1 - down) * 14)));
    paperTop.style.transform = `translate3d(0, ${(1 - down) * stage.clientHeight}px, 0) scale(${1 + creep(leans, "quote") + creep(leans, "signed")})`;
    drawTravel();
    if (now <= placeAt("quote").there) band.render();
    const eye = overYard(now);
    const { seen, close, x, y } = dockSeen(now);
    truck.eye = eye;
    // The truck stands in the dock's picture and is drawn as close as that.
    const early = laid && seen === 0 && now < placeAt("dock").there;
    truckLayer.style.visibility = early ? "visible" : seen > 0 ? "" : "hidden";
    truckLayer.style.opacity = early ? "0.001" : seen < 1 ? String(seen) : "";
    // It is in the dock's picture before the camera creeps up to both, and that is given back on the way down.
    const ground = placeAt("shelf");
    const yard = 1 + creep(leans, "dock") * (1 - during((now - ground.from) / ground.way, 0, 0.5));
    screen.style.transform = yard > 1 ? `scale(${yard})` : "";
    truckLayer.style.transform = `scale(${close > 1.0001 ? close : yard})`;
    truckLayer.style.transformOrigin =
      close > 1.0001 ? `${x * 100}% ${y * 100}%` : `50% ${dockMiddle * 100}%`;
    if (seen > 0) scene?.set(truck);
    // The model never takes its picture's place before somebody's eyes.
    else if (scene) slot.dataset.ready = "";
    // The picture that stands in for it leaves the same way.
    photo.style.transform = truck.away ? `translateX(${-150 * truck.away ** 2}%)` : "";
    shelf.come(over.ground);
    const step = String(stepAt(now));
    if (rail.dataset.at !== step) rail.dataset.at = step;
    const told = Math.max(1, Number(step));
    const from = steps[told - 1]!;
    const part = Math.min(1, Math.max(0, (now - from) / (steps[told]! - from)));
    // Unseen they are still there for the keyboard, not for the pointer.
    goods.style.pointerEvents = now < share("shelf", wordsOf("shelf").come)[0] ? "none" : "";
    rail.style.pointerEvents = now > placeAt("shelf").leaves + 0.1 || step === "0" ? "none" : "";
    fill.style.transform = `scaleX(${((told - 1 + part) / 5).toFixed(4)})`;
  };

  const tick = (_time: number, delta: number) => {
    const dt = Math.min(0.25, delta / 1000);
    player.tick(dt);
    const next = awaited?.();
    if (next) {
      awaited = null;
      next.focus({ preventScroll: true });
    }
    if (!laid && player.calm()) {
      laid = true;
      last = -1;
    }
    if (projection.complete()) shelf.fetch();
    // The model is a heavy file: it comes after everything on the way to it, but long before anybody is there.
    if (projection.complete() && player.calm()) askForTruck();
  };
  // The rail's names, and the way past all of it to the products, go there at once: no film is played on the way.
  const goTo = (id?: string) => {
    const place = PLACES.findIndex((each) => each.id === id);
    if (place < 0) return;
    // What stands there is asked for now, not once the page is at rest.
    if (id === "shelf") shelf.fetch();
    if (id === "dock") askForTruck();
    window.scrollTo({ top: begins() + STOPS[place]! * NOTCH, behavior: "instant" });
    gate.still?.();
    player.dissolve();
  };
  const go = (event: Event) =>
    goTo((event.target as Element).closest<HTMLElement>("[data-go]")?.dataset.go);
  rail.addEventListener("click", go);
  /*
   * The keyboard goes through the journey in the page's order: the opening screen, the rail, the products. What is not on
   * the screen cannot take the focus, so the picture goes there first; `awaited` takes it as soon as it is there.
   */
  let awaited: (() => HTMLElement | undefined) | null = null;
  const reachable = (element: Element) =>
    all(element, "a[href], button:not([disabled]), input").filter(
      (each) => each.tabIndex >= 0 && each.checkVisibility({ visibilityProperty: true }),
    );
  const tab = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return;
    const names = all(rail, "button");
    if (event.shiftKey && event.target === names[0]) {
      goTo("counter");
      awaited = () => reachable(hero).at(-1);
    } else if (!event.shiftKey && event.target === names.at(-1)) {
      goTo("shelf");
      awaited = () => reachable(goods)[0];
    } else return;
    event.preventDefault();
  };
  const railFocus = (event: FocusEvent) => {
    if (!(event.target as Element).matches(":focus-visible")) return;
    const now = Math.max(0, last);
    if (now < placeAt("design").there - 0.1) goTo("design");
    else if (now > placeAt("shelf").leaves + 0.1) goTo("dock");
  };
  rail.addEventListener("keydown", tab);
  rail.addEventListener("focusin", railFocus);
  const watcher = new ResizeObserver(() => {
    measure();
    placeTruck();
    last = -1;
  });
  watcher.observe(stage);
  gsap.ticker.add(tick);
  gate.reach = (way) => {
    const far = player.reach(way);
    return far <= 0 || far >= JOURNEY_SPAN ? null : begins() + far * NOTCH;
  };
  // The sections below are measured once the journey has its height, and again when the pictures and fonts are in.
  ScrollTrigger.refresh();
  const settle = window.setTimeout(() => ScrollTrigger.refresh(), 600);

  return {
    setInk(next) {
      scene?.setInk(next);
    },
    print: (next, name) => projection.print(next, name),
    dispose() {
      gone = true;
      gate.reach = null;
      gsap.ticker.remove(tick);
      window.clearTimeout(settle);
      rail.removeEventListener("click", go);
      rail.removeEventListener("keydown", tab);
      rail.removeEventListener("focusin", railFocus);
      watcher.disconnect();
      timeline.kill();
      context.revert();
      for (const [layer] of on) {
        for (const name of ["visibility", "opacity", "transform", "filter", "pointer-events"])
          layer.style.removeProperty(name);
      }
      veil.style.opacity = "";
      deskTop.style.transform = deskWords.style.transform = paperTop.style.transform = "";
      deskTop.style.opacity = deskShade.style.opacity = "";
      for (const name of ["visibility", "opacity", "transform", "transform-origin"])
        truckLayer.style.removeProperty(name);
      scene?.dispose();
      travel?.dispose();
      projection.dispose();
      delete host.dataset.live;
      shelf.come(0);
    },
  };
}
