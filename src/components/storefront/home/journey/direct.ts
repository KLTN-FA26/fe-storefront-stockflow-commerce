import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { BRAND } from "@/constants/brand";

import { LANDING_ASSETS } from "../data/landing-assets";
import type { BandStage } from "./band-stage";
import { downPage, PAPERS, QUOTE_LINES, SHOTS, type Shot } from "./papers";
import { createPlayer, type Moment } from "./player";
import { mountProjection } from "./projection";
import { FILM_LENGTH, JOURNEY_SPAN, PLACES, placeAt, stepAt, eased, speedAt } from "./reel";
import { CUP_MARKS } from "./stages";
import { EDGE_OFFSET, mountTravel, type Travel } from "./travel";
import type { TruckScene, TruckState } from "./truck-scene";

const TRUCK_MODEL_SRC = "/landing/3d/truck.glb";
/** Down the dock's photograph: the horizon the truck's scene is set on, and where its wheels meet the yard. */
const TRUCK_HORIZON = 0.47;
const TRUCK_WHEELS = 0.73;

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
 * the cup, the papers laid on the desk, the truck - and the player (player.ts) moves it to where the scroll asks.
 * Null when the browser cannot draw the film; the page then stays as served, every screen complete and stacked.
 */
export function directJourney(
  host: HTMLElement,
  {
    band,
    whip,
    ink,
  }: {
    band: BandStage;
    /** The blur of the swing between the page's own pictures. */
    whip: SVGFEGaussianBlurElement;
    ink: () => string;
  },
): Direction | null {
  const one = <T extends Element = HTMLElement>(selector: string) =>
    host.querySelector<T & HTMLElement>(selector)!;
  const all = (root: ParentNode, selector: string) =>
    Array.from(root.querySelectorAll<HTMLElement>(selector));
  const hero = one('[data-scene="hero"]');
  const desk = one('[data-scene="design"]');
  const paper = one('[data-scene="papers"]');
  const dock = one('[data-scene="truck"]');
  const screen = one("[data-film]");
  const cupLayer = one("[data-cup-layer]");
  const sheet = one("[data-sheet]");
  const dims = one<SVGSVGElement>("[data-dims]");
  const veil = one("[data-veil]");
  const rail = one("[data-rail]");
  const fill = one("[data-rail-fill]");
  const stage = host.firstElementChild as HTMLElement;

  let gone = false;
  let film: ReturnType<typeof mountProjection> = null;
  const player = createPlayer({
    scrolled: () => -(host.getBoundingClientRect().top - header()) / window.innerHeight,
    seen: () => {
      const box = host.getBoundingClientRect();
      return box.bottom > 0 && box.top < window.innerHeight;
    },
    loaded: (place) => film?.loaded(place) ?? false,
    show: (moment) => show(moment),
  });
  film = mountProjection({
    canvas: one<HTMLCanvasElement>("[data-film-canvas]") as unknown as HTMLCanvasElement,
    frame: one("[data-film-frame]"),
    calm: player.calm,
  });
  if (!film) return null;
  const projection = film;

  let headerHeight = 0;
  const header = () => headerHeight;
  const measure = () => {
    headerHeight = parseFloat(getComputedStyle(host).getPropertyValue("--header-h")) || 0;
  };
  host.dataset.live = "true";
  delete host.dataset.opening;
  host.style.setProperty("--span", String(JOURNEY_SPAN));
  measure();

  // ---- the first leg: along the counter to the design desk
  const leg = { done: 0 };
  const optics = one<HTMLCanvasElement>("[data-optics]") as unknown as HTMLCanvasElement;
  let travel: Travel | null = null;
  const drawTravel = () => {
    const p = leg.done;
    optics.style.visibility = travel && p > 0 && p < 1 ? "visible" : "hidden";
    if (!travel || p <= 0 || p >= 1) return;
    travel.draw({ way: eased(p), shutter: (speedAt(p) / 1.9) * (1 / 40) });
  };
  void mountTravel(optics, LANDING_ASSETS.P0.src, LANDING_ASSETS.P1.src, () => gone).then(
    (made) => {
      if (gone) return made?.dispose();
      travel = made;
    },
  );

  // ---- the truck, in three dimensions on the dock's photograph
  const truck: TruckState = { push: 0, lights: 0, away: 0, back: 1 };
  let scene: TruckScene | null = null;
  let truckAsked = false;
  const park = () =>
    projection.park(scene && ((on, width, height) => scene!.stand(on, width, height)));
  const placeTruck = () => {
    const frame = dock.querySelector<HTMLElement>("[data-frame]");
    if (!frame?.offsetHeight) return;
    // A wide and low window sees less of the dock's height: where the wheels would come down to the rail, the truck
    // stands as much further back as keeps them clear of it.
    const top = frame.offsetTop - frame.offsetHeight / 2;
    const floor = (rail.offsetTop - 30 - top) / frame.offsetHeight;
    const back = Math.min(
      1.45,
      Math.max(1, (TRUCK_WHEELS - TRUCK_HORIZON) / (floor - TRUCK_HORIZON)),
    );
    if (back === truck.back) return;
    truck.back = back;
    scene?.set(truck);
    if (scene) park();
  };
  const askForTruck = () => {
    if (truckAsked) return;
    truckAsked = true;
    import("./truck-scene")
      .then((module) =>
        module.mountTruckScene({
          slot: one("[data-truck-slot]"),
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
        park();
      })
      // Without the model the photograph of the truck stands in.
      .catch(() => undefined);
  };

  const timeline = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
  const swings: (() => void)[] = [];
  const strips = new Set<HTMLElement | SVGSVGElement>();
  /** Where each picture of a strip is this frame, and its blur: worked out by all swings, then written once. */
  const places = new Map<Element, readonly [string, string]>();
  const context = gsap.context(() => {
    const design = placeAt("design");
    const flat = placeAt("flat");
    const quote = placeAt("quote");
    const signed = placeAt("signed");
    const plan = placeAt("plan");
    const proof = placeAt("proof");
    const dockAt = placeAt("dock");
    const away = placeAt("away");

    // ---- words. They come as the camera slows down and stand when it does; they are the first thing to go.
    const words = (root: HTMLElement, at: number, leaves: number | null) => {
      const shade = all(root, "[data-shade]");
      if (shade.length)
        timeline.fromTo(
          shade,
          { opacity: 0 },
          { opacity: 1, duration: 0.5, ease: "sine.inOut" },
          at,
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
      // A figure runs up to its value by the clock, not with the film: wherever the film stands it is the real one.
      for (const figure of all(root, "[data-count]")) {
        const target = Number(figure.dataset.count);
        if (!(target >= 10)) continue;
        const counter = { value: target };
        timeline.call(
          () => {
            gsap.fromTo(
              counter,
              { value: Math.round(target * 0.35) },
              {
                value: target,
                duration: 0.8,
                ease: "power2.out",
                overwrite: true,
                onUpdate: () => {
                  figure.textContent = String(Math.round(counter.value));
                },
              },
            );
          },
          [],
          at + 0.1,
        );
      }
      if (leaves !== null) {
        timeline.fromTo(
          all(root, "[data-copy]"),
          { opacity: 1 },
          { opacity: 0, duration: 0.24, ease: "power1.in", immediateRender: false },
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
    all(hero, "[data-line]").forEach((line, row) => {
      timeline.fromTo(
        line,
        { yPercent: 0, y: 0 },
        { yPercent: -150, y: 0, duration: 0.4, ease: "power2.in" },
        row * 0.05,
      );
    });
    all(hero, "[data-body]").forEach((block, row) => {
      timeline.fromTo(
        block,
        { opacity: 1, y: 0 },
        { opacity: 0, y: -18, duration: 0.32, ease: "power1.in" },
        0.04 + row * 0.03,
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
      {
        mx: CUP_MARKS[1].x,
        my: CUP_MARKS[1].y,
        size: CUP_MARKS[1].size,
        duration: design.there - design.from,
        ease: "sine.inOut",
      },
      design.from,
    );
    timeline.to(
      cup,
      { turn: 0.25, duration: design.there - design.from - 0.05, ease: "sine.inOut" },
      design.from + 0.05,
    );
    // The table's edge stays on the line the way here kept it on.
    gsap.set(all(desk, "[data-plate]"), { yPercent: -EDGE_OFFSET * 115, scale: 1.15 });
    words(desk, design.there - 0.06, quote.leaves);
    timeline.fromTo(
      all(desk, "[data-fg]"),
      { opacity: 0, xPercent: 6 },
      { opacity: 0.6, xPercent: 0, duration: 0.5, ease: "sine.out" },
      design.there,
    );

    // ---- at the desk: the band opens from its seam, comes off the cup and hangs flat; a light goes along it and
    // leaves the safe area's line behind; its width and height are drawn
    const peel = flat.leaves;
    timeline.to(cup, { open: 1, duration: 0.85, ease: "sine.inOut" }, peel);
    timeline.to(cup, { place: 1, duration: 0.8, ease: "sine.inOut" }, peel + 0.12);
    timeline.to(cup, { check: 1, duration: 0.5, ease: "sine.inOut" }, peel + 0.72);
    timeline.to(cup, { dims: 1, duration: 0.42, ease: "sine.out" }, peel + 1.05);
    timeline.to(cup, { dims: 0, duration: 0.14, ease: "none" }, quote.leaves);

    /**
     * One swing of the camera between two pictures of the page: they are one strip going past the lens, `way` it
     * goes, the second lapped over the first. The blur is the swing's own speed: none at rest.
     */
    const swing = (
      from: readonly (HTMLElement | SVGSVGElement)[],
      into: HTMLElement,
      way: "up" | "left",
      at: number,
      duration: number,
    ) => {
      const reel = { at: 0 };
      const axis = way === "left" ? "X" : "Y";
      into.style.setProperty("--lap-to", way === "left" ? "90deg" : "180deg");
      const place = () => {
        const p = reel.at;
        // Only the swing the film is in, or has yet to come to, says where a picture is: two of them share one.
        if (p >= 1) return into.style.setProperty("--lap", "0");
        const gone_ = eased(p);
        const speed = speedAt(p) / 1.8;
        const filter = p > 0 && speed > 0.03 ? "url(#journey-whip)" : "";
        if (p > 0) {
          whip.setAttribute(
            "stdDeviation",
            axis === "X" ? `${(speed * 34).toFixed(1)} 0` : `0 ${(speed * 26).toFixed(1)}`,
          );
          for (const layer of from)
            places.set(layer, [`translate${axis}(${-gone_ * 100}%)`, filter]);
        }
        places.set(into, [`translate${axis}(${(1 - gone_) * 101}%)`, filter]);
        into.style.setProperty("--lap", String(Math.min(1, (1 - gone_) * 16)));
      };
      timeline.fromTo(reel, { at: 0 }, { at: 1, duration, ease: "none" }, at);
      for (const layer of [...from, into]) strips.add(layer);
      swings.push(place);
    };

    // ---- second leg: the camera tilts down over the desk to its top. The cup and its flat print stay on that desk
    // and go out of the frame with it, before the papers are named.
    swing([desk, cupLayer, sheet, dims], paper, "up", quote.from, quote.there - quote.from);
    // ---- third leg: it turns from the papers to the light table, where the proof lies.
    swing([paper], screen, "left", proof.from, proof.there - proof.from);

    // ---- the papers: the lens goes down the quote, the contract is laid over it and signed, then its plan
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
    gsap.set([page("signed"), page("plan")], { xPercent: 132, yPercent: 6, rotate: 7 });
    // The lens is still turning down when the desk comes into frame; then in to the quote's lines, down the page to
    // what is to pay, and the highlighter crosses the total.
    move(SHOTS.desk, quote.from + 0.35, 0.75);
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
    words(paper, quote.there - 0.2, proof.leaves);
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
    lay(page("plan"), plan.leaves + 0.05, 0.9);
    move(SHOTS.plan, plan.leaves + 0.1, 0.7);
    stroke(page("plan"), plan.leaves + 0.85);

    // ---- the places the film draws: their words over it
    PLACES.forEach((place, index) => {
      if (!place.shot || place.id === "dock") return;
      const root = one(
        place.id === "proof"
          ? '[data-scene="sample"]'
          : place.id === "cartons"
            ? '[data-scene="cartons"]'
            : `[data-note="${place.id}"]`,
      );
      const { there } = placeAt(place.id);
      words(root, there - 0.5, placeAt(PLACES[index + 1]!.id).leaves);
    });

    // ---- the dock: the lamps come on, and at the end the truck pulls away
    words(dock, dockAt.there, null);
    timeline.fromTo(
      truck,
      { lights: 0 },
      { lights: 1, duration: 0.4, ease: "power1.in" },
      dockAt.there + 0.35,
    );
    timeline.fromTo(
      truck,
      { away: 0 },
      { away: 1, duration: away.arrives - away.leaves - 0.1, ease: "none" },
      away.leaves + 0.1,
    );
    timeline.fromTo(
      all(dock, "[data-lamp]"),
      { opacity: 0 },
      { opacity: 1, duration: 0.4, ease: "power1.in" },
      dockAt.there + 0.35,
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
    [paper, placeAt("quote").leaves, placeAt("proof").there],
    [screen, placeAt("proof").leaves, placeAt("dock").there + 0.02],
    [dock, placeAt("dock").there - handed, FILM_LENGTH + 1],
    ...PLACES.flatMap((place, index) =>
      place.note
        ? [
            [
              one(`[data-note="${place.id}"]`),
              placeAt(place.id).there - 0.7,
              placeAt(PLACES[index + 1]!.id).leaves + 0.45,
            ] as const,
          ]
        : [],
    ),
    [one('[data-scene="sample"]'), placeAt("proof").there - 0.7, placeAt("window").leaves + 0.45],
    [one('[data-scene="cartons"]'), placeAt("cartons").there - 0.7, placeAt("aisle").leaves + 0.45],
  ];
  /** The moment each stage begins to be told, for the rail's line. */
  const steps = [1, 2, 3, 4, 5].map((step) => {
    let at = 0;
    while (at < FILM_LENGTH && stepAt(at) < step) at += 0.02;
    return at;
  });
  steps.push(FILM_LENGTH);

  let last = -1;
  let shade = "";
  const show = ({ now, rate, leans, veil: dark, cut }: Moment) => {
    const deep = dark.toFixed(3);
    if (deep !== shade) veil.style.opacity = shade = deep;
    projection.show(now, leans, rate);
    if (now === last) return;
    // Seeks do not start the figures running; playing does.
    timeline.time(now, cut);
    last = now;
    for (const [layer, from, to] of on) {
      const seen = now >= from && now <= to ? "visible" : "hidden";
      if (layer.style.visibility !== seen) layer.style.visibility = seen;
    }
    for (const [layer, at] of [
      [desk, placeAt("design").there],
      [dock, placeAt("dock").there],
    ] as const) {
      // The film ends on this very picture; the page's own takes over from an identical frame.
      layer.style.opacity = String(Math.min(1, Math.max(0, (now - at + handed) / handed)));
    }
    places.clear();
    for (const place of swings) place();
    for (const layer of strips) {
      const [transform, filter] = places.get(layer) ?? ["", ""];
      layer.style.transform = transform;
      layer.style.filter = filter;
    }
    drawTravel();
    if (now <= placeAt("quote").there) band.render();
    scene?.set(truck);
    const step = String(stepAt(now));
    if (rail.dataset.at !== step) rail.dataset.at = step;
    const told = Math.max(1, Number(step));
    const from = steps[told - 1]!;
    const part = Math.min(1, Math.max(0, (now - from) / (steps[told]! - from)));
    fill.style.transform = `scaleX(${((told - 1 + part) / 5).toFixed(4)})`;
  };

  const tick = (_time: number, delta: number) => {
    // A frame that came very late does not throw the film forward.
    player.tick(Math.min(0.05, delta / 1000));
    if (projection.complete() && player.calm()) askForTruck();
  };
  const watcher = new ResizeObserver(() => {
    measure();
    placeTruck();
    last = -1;
  });
  watcher.observe(stage);
  gsap.ticker.add(tick);
  // The sections below are measured once the journey has its height, and again when the pictures and fonts are in.
  ScrollTrigger.refresh();
  const settle = window.setTimeout(() => ScrollTrigger.refresh(), 600);

  return {
    setInk(next) {
      if (!scene) return;
      scene.setInk(next);
      park();
    },
    print: (next, name) => projection.print(next, name),
    dispose() {
      gone = true;
      gsap.ticker.remove(tick);
      window.clearTimeout(settle);
      watcher.disconnect();
      timeline.kill();
      context.revert();
      for (const [layer] of on) {
        for (const name of ["visibility", "opacity", "transform", "filter"])
          layer.style.removeProperty(name);
      }
      veil.style.opacity = "";
      scene?.dispose();
      travel?.dispose();
      projection.dispose();
      delete host.dataset.live;
    },
  };
}
