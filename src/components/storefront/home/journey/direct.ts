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
  eased,
  FILM_LENGTH,
  JOURNEY_SPAN,
  NOTCH,
  placeAt,
  speedAt,
  stepAt,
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
    scrolled: () => -(host.getBoundingClientRect().top - header()) / NOTCH,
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
  const placeTruck = () => {
    const frame = dock.querySelector<HTMLElement>("[data-frame]");
    if (!frame?.offsetHeight) return;
    // A wide and low window sees less of the dock's height: where the wheels would come down to the rail, the truck
    // stands as much further back as keeps them clear of it.
    const top = frame.offsetTop - frame.offsetHeight / 2;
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
          still: player.calm,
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
  const timeline = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
  const context = gsap.context(() => {
    const design = placeAt("design");
    const flat = placeAt("flat");
    const quote = placeAt("quote");
    const signed = placeAt("signed");
    const print = placeAt("print");
    const dockAt = placeAt("dock");

    // ---- words. They come as the camera slows down and stand when it does; they are the first thing to go.
    const words = (root: HTMLElement, at: number, leaves: number | null, takes = 0.24) => {
      const shade = all(root, "[data-shade]");
      if (shade.length)
        timeline.fromTo(
          shade,
          { opacity: 0 },
          { opacity: 1, duration: 0.5, ease: "sine.inOut" },
          // Their dark is there before they are.
          Math.max(0, at - 0.4),
        );
      for (const kicker of all(root, "[data-kicker]"))
        timeline.fromTo(kicker, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.35 }, at);
      // One tween a line: a staggered tween leaves all but its first target unplaced until its turn comes.
      all(root, "[data-line]").forEach((line, row) => {
        timeline.fromTo(
          line,
          { yPercent: 150 },
          { yPercent: 0, duration: 0.5, ease: "power3.out" },
          at + 0.05 + row * 0.07,
        );
      });
      all(root, "[data-figure], [data-body]").forEach((block, row) => {
        timeline.fromTo(
          block,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: 0.35 },
          at + 0.16 + row * 0.06,
        );
      });
      // A figure runs up to its value.
      for (const figure of all(root, "[data-count]")) {
        const target = Number(figure.dataset.count);
        if (!(target >= 10)) continue;
        const from = Math.round(target * 0.35);
        const counter = { value: from };
        timeline.fromTo(
          counter,
          { value: from },
          {
            value: target,
            duration: 0.35,
            onUpdate: () => {
              figure.textContent = String(Math.round(counter.value));
            },
          },
          at + 0.1,
        );
      }
      if (leaves !== null) {
        timeline.fromTo(
          all(root, "[data-copy]"),
          { opacity: 1 },
          { opacity: 0, duration: takes, ease: "power1.in", immediateRender: false },
          leaves,
        );
        if (shade.length)
          timeline.fromTo(
            shade,
            { opacity: 1 },
            { opacity: 0, duration: 0.4, ease: "sine.inOut", immediateRender: false },
            leaves,
          );
      }
    };

    // ---- the opening screen: its words come in by themselves, in the stylesheet; the film only takes them away.
    // Where they stand is written down at once: read back later, on a page opened further down, it would be some
    // half-way moment of their coming in, and that is how they would stay.
    all(hero, "[data-body]").forEach((block, row) => {
      timeline.fromTo(
        block,
        { opacity: 1, y: 0 },
        { opacity: 0, y: -18, duration: 0.32, ease: "power1.in" },
        row * 0.03,
      );
    });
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
    // They leave with the desk they are read over, not before it: whoever stops there has a picture with its words.
    words(desk, design.there - 0.06, quote.leaves, (quote.there - quote.leaves) * 0.68);
    // ---- at the desk: the template the print was made from comes out from behind the cup, opens to its right and hangs
    // there while the cup makes room; its width and height are drawn. The page may be left standing anywhere on the way,
    // so all of it goes at one pace from one place to the next, and no moment of it is a thing half done.
    const peel = flat.leaves;
    const along = flat.arrives - peel;
    timeline.to(cup, { stand: 2, duration: along * 0.9, ease: "sine.inOut" }, peel);
    // Its free end comes round behind the cup and then out to the right: that is what is seen of it, and takes longest.
    // The sheet goes to the right ahead of it, so that nothing ever shows on the cup's left.
    timeline.to(cup, { place: 0.5, duration: along * 0.27, ease: "sine.in" }, peel);
    timeline.to(cup, { place: 1, duration: along * 0.63, ease: "sine.out" }, peel + along * 0.27);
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
    words(paper, quote.there - 0.2, print.leaves);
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
      paper,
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
    words(one('[data-scene="print"]'), print.there - 0.5, placeAt("warehouse").leaves);
    words(one('[data-scene="warehouse"]'), placeAt("warehouse").there - 0.5, dockAt.leaves);

    // ---- the dock
    const shelfAt = placeAt("shelf");
    words(dock, dockAt.there - 0.32, shelfAt.leaves);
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
    timeline.fromTo(
      all(goods, "[data-copy], [data-shade]"),
      { opacity: 0 },
      { opacity: 1, duration: 0.5, ease: "sine.inOut" },
      shelfAt.there - 0.35,
    );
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
    [desk, placeAt("design").there - handed, placeAt("quote").there],
    [cupLayer, -1, placeAt("quote").there],
    [sheet, -1, placeAt("quote").there],
    [dims, -1, placeAt("quote").there],
    // The papers and the film stand ready just outside the window while the camera is still at the desk, so the browser
    // has painted them before they are needed.
    [paper, placeAt("design").there, placeAt("print").there],
    [screen, placeAt("design").there, FILM_LENGTH + 1],
    [one('[data-scene="print"]'), placeAt("print").there - 0.7, placeAt("warehouse").leaves + 0.45],
    [
      one('[data-scene="warehouse"]'),
      placeAt("warehouse").there - 0.7,
      placeAt("dock").leaves + 0.45,
    ],
    [dock, placeAt("dock").leaves, placeAt("shelf").there],
    [goods, placeAt("shelf").there - GOODS, FILM_LENGTH + 1],
  ];
  /** The moment each stage begins to be told, for the rail's line. */
  const steps = [1, 2, 3, 4, 5].map((step) => {
    let at = 0;
    while (at < FILM_LENGTH && stepAt(at) < step) at += 0.02;
    return at;
  });
  steps.push(placeAt("dock").arrives);

  let last = -1;
  let shade = "";
  const show = ({ now, rate, leans, veil: dark, hold }: Moment) => {
    speed = Math.abs(rate);
    if (hold !== null) {
      window.scrollTo({ top: begins() + hold * NOTCH, behavior: "instant" });
    }
    const deep = dark.toFixed(3);
    if (deep !== shade) veil.style.opacity = shade = deep;
    projection.show(now, leans, rate);
    if (now === last) return;
    timeline.time(now);
    last = now;
    for (const [layer, from, to] of on) {
      const seen = now >= from && now <= to ? "visible" : "hidden";
      if (layer.style.visibility !== seen) layer.style.visibility = seen;
    }
    // The page's own picture of the desk takes over from the identical frame the way there ends on.
    desk.style.opacity = String(
      Math.min(1, Math.max(0, (now - placeAt("design").there + handed) / handed)),
    );
    const down = eased(tiltDown.at);
    const lifted = down > 0 ? `translate3d(0, ${-down * stage.clientHeight}px, 0)` : "";
    for (const layer of [deskTop, deskWords, cupLayer, sheet, dims]) layer.style.transform = lifted;
    paper.style.setProperty("--lap", String(Math.min(1, (1 - down) * 14)));
    paperTop.style.transform = `translate3d(0, ${(1 - down) * stage.clientHeight}px, 0)`;
    drawTravel();
    if (now <= placeAt("quote").there) band.render();
    const eye = overYard(now);
    const { seen, close, x, y } = dockSeen(now);
    truck.eye = eye;
    // The truck stands in the dock's picture and is drawn as close as that.
    truckLayer.style.visibility = seen > 0 ? "" : "hidden";
    truckLayer.style.opacity = seen < 1 ? String(seen) : "";
    truckLayer.style.transform = close > 1.0001 ? `scale(${close})` : "";
    truckLayer.style.transformOrigin = `${x * 100}% ${y * 100}%`;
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
    // Unseen it is still there for the keyboard, not for the pointer.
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
        for (const name of ["visibility", "opacity", "transform", "filter"])
          layer.style.removeProperty(name);
      }
      veil.style.opacity = "";
      deskTop.style.transform = deskWords.style.transform = paperTop.style.transform = "";
      for (const name of ["visibility", "opacity", "transform", "transform-origin"])
        truckLayer.style.removeProperty(name);
      for (const figure of all(host, "[data-count]")) figure.textContent = figure.dataset.count!;
      scene?.dispose();
      travel?.dispose();
      projection.dispose();
      delete host.dataset.live;
      shelf.come(0);
    },
  };
}
