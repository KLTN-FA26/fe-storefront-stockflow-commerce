"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";

import { BRAND } from "@/constants/brand";
import { cn } from "@/lib/cn";

import { LANDING_ASSETS, PRINT_ZONES, type LandingAssetId } from "../data/landing-assets";
import { LANDING_FACTS, LANDING_LINKS } from "../data/landing-facts";
import { QuoteLink, ShopNameField } from "../hero-controls";
import { useShopName } from "../shop-name";
import { drawUnrolled, UNROLL_REACH, type FlatArea } from "./flat-template";
import { downPage, Papers, PAPERS, QUOTE_LINES, SHOTS, type Shot } from "./papers";
import type { TruckScene, TruckState } from "./truck-scene";
import { PlatePrint, PRESS_CUPS, PROOF_CUPS, ProofSheet } from "./proof-sheet";

import { drawCupComposite } from "./cup-composite";
import css from "./journey.module.css";
import {
  BEATS,
  BRIDGE,
  BRIDGES,
  CUP_MARKS,
  JOURNEY_EXIT,
  JOURNEY_SPAN,
  type Move,
  PASS,
  restFor,
  STAGE_MOVES,
  STAGES,
  STARTS,
  type Stage,
} from "./stages";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const share = (value: number) => `${value * 100}%`;

const button =
  "inline-flex h-12 items-center justify-center rounded-[var(--r-md)] px-6 text-base font-semibold transition-colors";

/**
 * The picture behind a screen and whatever stands in it. The box keeps the photograph's 16:9 shape and covers the
 * screen, so a thing placed in shares of the box stays on the same spot of the photograph at any window size, and
 * moves with it when the timeline pushes in. A stage that moves on to a second picture lays it over the first, with
 * what belongs to the first (`under`) beneath it.
 */
function Plate({
  id,
  then,
  under,
  over,
  lens = false,
  children,
}: {
  id: LandingAssetId;
  then?: LandingAssetId | undefined;
  under?: React.ReactNode;
  /** What belongs to the second picture and lies over it. */
  over?: React.ReactNode;
  /** The picture is looked at through a lens that moves over it (`SHOTS`), not just pushed in. */
  lens?: boolean;
  children?: React.ReactNode;
}) {
  const asset = LANDING_ASSETS[id];
  const next = then ? LANDING_ASSETS[then] : null;
  if (!asset.ready) return null;
  const box = (
    <div {...(lens ? { "data-lens": "" } : { "data-plate": "" })} className={css.plateBox}>
      <Image
        src={asset.src}
        alt=""
        width={asset.width}
        height={asset.height}
        sizes="100vw"
        className={css.plate}
        {...(id === "P0" ? { priority: true } : {})}
      />
      {under}
      {next?.ready ? (
        <Image
          data-plate-then
          src={next.src}
          alt=""
          width={next.width}
          height={next.height}
          sizes="100vw"
          className={css.plate}
        />
      ) : null}
      {next?.ready ? over : null}
      {children}
    </div>
  );
  return (
    <div data-frame className={css.plateFrame}>
      {lens ? (
        <div data-tilt className={css.tilt}>
          {box}
        </div>
      ) : (
        box
      )}
    </div>
  );
}

/** A cut-out laid over the plate, when its file is supplied. */
/** The truck's model, and the moment of the journey its download starts (the dock is stage 5). */
const TRUCK_MODEL_SRC = "/landing/3d/truck.glb";

function CutOut({
  id,
  className,
  kind,
  onLoad,
}: {
  id: LandingAssetId;
  className?: string | undefined;
  kind: string;
  /** Given by a composite, which shows what it lays on the picture only once the picture is there. */
  onLoad?: (() => void) | undefined;
}) {
  const asset = LANDING_ASSETS[id];
  if (!asset.ready) return null;
  return (
    <Image
      {...{ [`data-${kind}`]: "" }}
      src={asset.src}
      alt=""
      width={asset.width}
      height={asset.height}
      sizes="60vw"
      className={className}
      {...(onLoad ? { onLoad, loading: "eager" as const } : {})}
    />
  );
}

/** The carton's label of the warehouse stage: the carton's code and the visitor's shop name, on the blank label. */
function CartonLabel({ name }: { name: string }) {
  const zone = PRINT_ZONES.carton;
  return (
    <div
      className={css.label}
      style={{
        left: share(zone.left),
        top: share(zone.top),
        width: share(zone.width),
        height: share(zone.height),
      }}
    >
      <div data-label-print className={css.labelPrint}>
        <small>LPN</small>
        <span className={css.barcode} />
        <strong>{name}</strong>
      </div>
      <span data-scan className={css.scan} />
    </div>
  );
}

/**
 * The truck of the last stage: the photograph only (no truck is ever drawn - without the photograph the dock stands
 * empty). The side of its cargo box is square to the lens, so the storefront's logo and the stripe in the visitor's
 * colour are laid flat on it and multiplied into the paint; seams and rivets are drawn back over them.
 */
function Truck({ ink }: { ink: string }) {
  const zone = PRINT_ZONES.truck;
  const [shown, setShown] = useState(false);
  if (!LANDING_ASSETS.T1.ready) return null;
  return (
    <div data-truck className={css.truck}>
      <CutOut id="T1" kind="cut" className={css.fill} onLoad={() => setShown(true)} />
      <div
        hidden={!shown}
        className={css.livery}
        style={{
          left: share(zone.left),
          top: share(zone.top),
          width: share(zone.width),
          height: share(zone.height),
        }}
      >
        <span className={css.wordmark}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a decal inside a composite, sized by its box */}
          <img src={BRAND.logoSrc} alt="" />
          {BRAND.wordmark.primary}
          <em>{BRAND.wordmark.accent}</em>
        </span>
        <span className={css.stripe} style={{ background: ink || undefined }} />
        <span className={css.seams} />
      </div>
      <span data-lamp hidden={!shown} className={css.headlamp} />
      <span data-lamp hidden={!shown} className={css.tailLamp} />
    </div>
  );
}

function StageScreen({
  stage,
  index,
  ink,
  name,
  methods,
}: {
  stage: Stage;
  index: number;
  ink: string;
  name: string;
  /** The print methods' names from the print configuration, when it answered. */
  methods: readonly string[];
}) {
  return (
    <article data-scene={stage.id} data-words={stage.words} className={css.scene}>
      <Plate
        id={stage.plate}
        then={stage.plateThen}
        lens={stage.id === "papers"}
        under={
          stage.id === "sample" ? (
            <>
              <ProofSheet ink={ink} name={name} />
              <PlatePrint cups={PROOF_CUPS} ink={ink} name={name} />
            </>
          ) : null
        }
        over={
          stage.id === "sample" ? <PlatePrint cups={PRESS_CUPS} ink={ink} name={name} then /> : null
        }
      >
        {stage.id === "papers" ? <Papers /> : null}
        {stage.id === "cartons" ? <CartonLabel name={name} /> : null}
        {stage.id === "truck" ? (
          <>
            {/*
              Where the 3D truck is mounted: over the dock, under the foreground and the words. While this slot
              is empty - no WebGL, reduced motion, the model not arrived - the photograph below stands in; once
              the canvas is in it, the stylesheet hides the photograph.
            */}
            <div data-truck-slot className={css.truckSlot} />
            <Truck ink={ink} />
          </>
        ) : null}
      </Plate>
      {stage.foreground ? (
        <CutOut
          id={stage.foreground}
          kind="fg"
          className={cn(css.foreground, css[`fg${stage.foreground}`])}
        />
      ) : null}
      <div data-shade className={css.shade} />
      <div data-copy className={css.words}>
        <div className={css.lead}>
          <p data-kicker className={css.kicker}>
            <span>{String(index + 1).padStart(2, "0")}</span> /{" "}
            {String(STAGES.length).padStart(2, "0")}
          </p>
          <h3 className={css.title}>
            {stage.lines.map((line) => (
              <span key={line} className={css.mask}>
                <span data-line>{line}</span>
              </span>
            ))}
          </h3>
          {stage.id === "truck" ? (
            <Link data-body href={LANDING_LINKS.process} className={css.link}>
              Xem đủ quy trình và thời hạn
            </Link>
          ) : null}
        </div>
        <div className={css.facts}>
          <p data-figure className={css.figure}>
            <strong data-count={stage.figure.value}>{stage.figure.value}</strong>
            <span>{stage.figure.unit}</span>
            <small>{stage.figure.label}</small>
          </p>
          <p data-body className={css.body}>
            {stage.body}
          </p>
          {stage.id === "sample" && methods.length > 0 ? (
            <p data-body className={css.aside}>
              {methods.join(" · ")}
            </p>
          ) : null}
        </div>
      </div>
    </article>
  );
}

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

/**
 * Sections 1 and 2 of the home page: the opening screen and the five stages of an order, told with photographs.
 * As served, and for a visitor who asked for less motion, the screens are stacked and complete. Otherwise they are
 * laid over one another in a sticky stage and one scrubbed timeline brings each in turn through a soft-edged pass
 * from the right, moves its picture, reveals its words line by line and plays what only that stage has: the print
 * band coming off the cup and lying flat, the lens going down the quote to the signatures and the payment plan, the
 * proof and the plant's printed cups, the carton's code under the scanner, the truck leaving the dock.
 */
export function ImageJourney({
  methods = [],
  flatArea = null,
}: {
  methods?: readonly string[];
  /** The 12 oz cup's flat print area as the print configuration stores it; no figure is shown without it. */
  flatArea?: FlatArea | null;
}) {
  const { name, ink, printedName, setCupShot } = useShopName();
  const root = useRef<HTMLElement>(null);
  const cup = useRef<HTMLDivElement>(null);
  const printed = useRef<HTMLCanvasElement>(null);
  const unrolled = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [live, setLive] = useState(false);
  /** How much of the band is off the cup right now, and what the scroll redraws the cup with. */
  const fed = useRef(0);
  const look = useRef({ photo, ink, name });
  const paint = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (!LANDING_ASSETS.C1.ready) return;
    const image = new window.Image();
    image.onload = () => setPhoto(image);
    image.src = LANDING_ASSETS.C1.src;
  }, []);

  // The cup is redrawn when the name or the colour changes; the closing section gets a copy once typing rests.
  useEffect(() => {
    look.current = { photo, ink, name };
    paint.current = () => {
      const now = look.current;
      // Until the photograph is here nothing is drawn: no stand-in cup flashes up before it.
      if (!now.photo && LANDING_ASSETS.C1.ready) return;
      if (printed.current)
        drawCupComposite(printed.current, {
          photo: now.photo,
          ink: now.ink,
          text: now.name,
          fed: fed.current,
        });
      if (unrolled.current) drawUnrolled(unrolled.current, now.ink, now.name, fed.current);
    };
    paint.current();
    if (!ink) return;
    const timer = window.setTimeout(() => {
      // The copy always shows the whole print, wherever the scroll has the band.
      const whole = document.createElement("canvas");
      whole.width = 800;
      whole.height = 1000;
      drawCupComposite(whole, { photo, ink, text: name });
      setCupShot(whole.toDataURL("image/webp", 0.9));
    }, 400);
    return () => window.clearTimeout(timer);
  }, [photo, ink, name, setCupShot]);

  // The 3D truck: its stripe follows the colour the visitor picks.
  const truckScene = useRef<TruckScene | null>(null);
  const inkNow = useRef(ink);
  useEffect(() => {
    inkNow.current = ink;
    truckScene.current?.setInk(ink);
  }, [ink]);

  useEffect(() => {
    const host = root.current;
    if (!host || window.matchMedia(REDUCED_MOTION).matches) return;
    gsap.registerPlugin(ScrollTrigger);
    // A stage without a foreground has nothing to tween there; that is not worth a warning.
    gsap.config({ nullTargetWarn: false });
    // The stage's layout must be the live one before the scroll is measured, not a render later.
    host.dataset.live = "true";
    host.style.setProperty("--span", String(JOURNEY_SPAN));
    setLive(true);
    // What the scroll asks of the 3D truck; kept here so the scene, which arrives late, starts from it.
    const truck: TruckState = { push: 0, lights: 0, away: 0, back: 1 };
    const driveTruck = () => truckScene.current?.set(truck);
    // The dock's photograph covers the stage, so a wide and low window sees less of its height. The truck's wheels
    // must stay clear above the rail: where they would not, it stands as much further back as that takes.
    const placeTruck = () => {
      const frame = host.querySelector<HTMLElement>('[data-scene="truck"] [data-frame]');
      const rail = host.querySelector<HTMLElement>("[data-rail]");
      if (!frame || !rail || !frame.offsetHeight) return;
      const top = frame.offsetTop;
      const floor = (rail.offsetTop - 30 - top) / frame.offsetHeight;
      truck.back = Math.min(
        1.45,
        Math.max(1, (TRUCK_WHEELS - TRUCK_HORIZON) / (floor - TRUCK_HORIZON)),
      );
      driveTruck();
    };
    placeTruck();
    const watcher = new ResizeObserver(placeTruck);
    watcher.observe(host);
    let truckAsked = false;
    let gone = false;
    const askForTruck = () => {
      const slot = host.querySelector<HTMLElement>("[data-truck-slot]");
      if (truckAsked || !slot) return;
      truckAsked = true;
      // Without WebGL, or when the model does not arrive, the slot stays empty and the photograph stands in.
      import("./truck-scene")
        .then((module) =>
          module.mountTruckScene({
            slot,
            model: TRUCK_MODEL_SRC,
            plate: LANDING_ASSETS.P5.src,
            logo: BRAND.logoSrc,
            wordmark: BRAND.wordmark,
            ink: inkNow.current,
            fontFamily: getComputedStyle(host).fontFamily,
          }),
        )
        .then((scene) => {
          if (gone) return scene.dispose();
          truckScene.current = scene;
          scene.set(truck);
        })
        .catch(() => undefined);
    };
    const context = gsap.context(() => {
      const scenes = gsap.utils.toArray<HTMLElement>("[data-scene]");
      const within = (scene: HTMLElement, selector: string) =>
        Array.from(scene.querySelectorAll<HTMLElement>(selector));
      const header = () => parseFloat(getComputedStyle(host).getPropertyValue("--header-h")) || 0;
      const timeline = gsap.timeline({
        defaults: { ease: "power2.out" },
        scrollTrigger: {
          trigger: host,
          start: () => `top ${header()}px`,
          end: "bottom bottom",
          // The picture follows the scroll over a second: a wheel's separate notches become one movement.
          scrub: 1,
          invalidateOnRefresh: true,
          snap: {
            // Where a stopped scroll is eased to (stages.ts): on to a composed moment, never far against the hand.
            snapTo: (progress, self) =>
              restFor(progress * JOURNEY_SPAN, self?.direction ?? 1) / JOURNEY_SPAN,
            duration: { min: 0.4, max: 1.1 },
            delay: 0.14,
            ease: "power2.inOut",
            inertia: false,
          },
        },
      });
      const [, DESIGN, PAPERS_AT, SAMPLE, CARTONS, TRUCK, END] = STARTS;

      // ---- the opening screen plays once on arrival; the scroll only takes it away
      const hero = scenes[0]!;
      gsap.from(within(hero, "[data-line]"), {
        yPercent: 110,
        duration: 1,
        stagger: 0.1,
        ease: "power4.out",
      });
      gsap.from(within(hero, "[data-body]"), {
        opacity: 0,
        y: 18,
        duration: 0.8,
        delay: 0.4,
        stagger: 0.09,
        ease: "power2.out",
      });
      timeline.to(
        within(hero, "[data-copy]"),
        { opacity: 0, y: -40, duration: 0.3, ease: "power1.in" },
        0.3,
      );
      timeline.fromTo(
        within(hero, "[data-plate]"),
        { scale: 1.04 },
        { scale: 1.14, duration: 1, ease: "none" },
        0,
      );

      // ---- the cup: on the counter, then on the designer's desk, then it leaves with its print laid flat
      const mark = (index: 0 | 1) => {
        const at = CUP_MARKS[index];
        return { "--mx": at.x, "--my": at.y, scale: at.size };
      };
      gsap.set(cup.current, { ...mark(0), xPercent: -50, yPercent: -50, opacity: 1 });
      gsap.from(cup.current, { yPercent: -46, duration: 1.1, ease: "power3.out" });
      timeline.to(cup.current, { ...mark(1), duration: 0.56, ease: "sine.inOut" }, DESIGN - 0.5);
      const peel = { fed: 0 };
      timeline.to(
        peel,
        {
          fed: 1,
          duration: 0.4,
          ease: "sine.inOut",
          onUpdate: () => {
            fed.current = peel.fed;
            paint.current();
          },
        },
        DESIGN + BEATS.design.words + 0.06,
      );
      timeline.fromTo(
        "[data-flat-note]",
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.1 },
        DESIGN + BEATS.design.flat - 0.12,
      );
      // The camera tilts down to the desk's top: the cup and its flat print leave upwards with the desk.
      timeline.to(
        cup.current,
        { "--my": CUP_MARKS[1].y - 1.1, duration: PASS * 0.8, ease: "power3.in" },
        PAPERS_AT - PASS,
      );
      timeline.set(cup.current, { visibility: "hidden" }, PAPERS_AT - PASS * 0.2);

      // ---- every stage: the move that brings the camera to it, its picture's drift, its words.
      // The journey is one camera going from place to place; no stage is laid over the one before it and no light
      // is flashed between two. Each stage is reached by one move, made on the pictures' frames (the drift below
      // is on the picture inside its frame, so the two never fight):
      //   design   rack focus: the cup is held and the focus goes from the counter to the desk behind it
      //   papers   tilt down: off the screen and the cup, over the desk's edge, onto the sheet lying on the desk
      //   sample   track right, out of the office through its wall into the plant
      //   cartons  crane up and over: the plant drops away below, the warehouse comes down from above
      //   truck    fly through: down the warehouse's aisle, where the dock is first seen small, and out to it
      // A wall, a floor or a desk's edge is the dark the two pictures are apart by; both are soft while they move.
      const frameOf = (scene: HTMLElement) => within(scene, "[data-frame]");
      const WALL = 0.26;
      const travel = (
        before: HTMLElement,
        scene: HTMLElement,
        axis: "x" | "y",
        towards: 1 | -1,
        from: number,
      ) => {
        const [leaving] = frameOf(before);
        const [arriving] = frameOf(scene);
        if (!leaving || !arriving) return;
        const reach = () =>
          (axis === "x" ? leaving.offsetWidth : leaving.offsetHeight) * (1 + WALL) * towards;
        const move = { t: 0 };
        const place = () => {
          const soft = `blur(${(Math.sin(Math.PI * move.t) * 16).toFixed(2)}px)`;
          const depth = 1 + Math.sin(Math.PI * move.t) * 0.05;
          gsap.set(leaving, { [axis]: -move.t * reach(), scale: depth, filter: soft });
          gsap.set(arriving, { [axis]: (1 - move.t) * reach(), scale: depth, filter: soft });
        };
        timeline.set(scene, { autoAlpha: 1 }, from);
        timeline.fromTo(
          move,
          { t: 0 },
          { t: 1, duration: PASS, ease: "power3.inOut", immediateRender: false, onUpdate: place },
          from,
        );
      };
      const flyThrough = (
        before: HTMLElement,
        scene: HTMLElement,
        opening: { x: number; y: number; from: number },
        from: number,
      ) => {
        const [leaving] = frameOf(before);
        const [arriving] = frameOf(scene);
        if (!leaving || !arriving) return;
        const origin = `${opening.x}% ${opening.y}%`;
        // Seen through the opening, the picture has a soft edge until it is the whole frame (the stylesheet).
        arriving.dataset.portal = "";
        const fly = { t: 0 };
        const place = () => {
          // One zoom for both pictures: the next place grows from the opening at the pace this one goes by.
          const zoom = Math.pow(1 / opening.from, fly.t);
          const soft = Math.sin(Math.PI * fly.t) * 9;
          gsap.set(leaving, {
            scale: zoom,
            transformOrigin: origin,
            filter: `blur(${soft.toFixed(2)}px)`,
          });
          gsap.set(arriving, {
            scale: opening.from * zoom,
            transformOrigin: origin,
            filter: `blur(${(soft * 0.5).toFixed(2)}px)`,
            "--open": Math.max(0, (fly.t - 0.84) / 0.16),
            opacity: Math.min(1, fly.t / 0.22),
          });
        };
        timeline.set(scene, { autoAlpha: 1 }, from);
        timeline.fromTo(
          fly,
          { t: 0 },
          { t: 1, duration: PASS, ease: "power2.inOut", immediateRender: false, onUpdate: place },
          from,
        );
      };
      const go = (before: HTMLElement, scene: HTMLElement, move: Move, from: number) => {
        if (move.kind === "travel") travel(before, scene, move.axis, move.towards, from);
        else if (move.kind === "fly") flyThrough(before, scene, move, from);
        else {
          timeline.fromTo(
            frameOf(before),
            { filter: "blur(0px)" },
            { filter: "blur(14px)", duration: PASS * 0.6, ease: "sine.in", immediateRender: false },
            from,
          );
          timeline.to(
            scene,
            { autoAlpha: 1, duration: PASS * 0.5, ease: "sine.inOut" },
            from + PASS * 0.3,
          );
          timeline.fromTo(
            frameOf(scene),
            { filter: "blur(16px)" },
            { filter: "blur(0px)", duration: PASS * 0.62, ease: "sine.out" },
            from + PASS * 0.42,
          );
        }
      };
      scenes.slice(1).forEach((scene, offset) => {
        const index = offset + 1;
        const stage = STAGES[offset]!;
        const at = STARTS[index]!;
        const next = STARTS[index + 1]!;
        const length = next - at;
        const before = scenes[index - 1]!;
        const from = at - PASS;
        gsap.set(scene, { autoAlpha: 0 });
        // The places passed on the way, each reached by its own move and left by the next.
        const passed = BRIDGES.filter((bridge) => bridge.before === stage.id);
        const first = from - passed.length * BRIDGE;
        let leaving = before;
        passed.forEach((bridge, row) => {
          const shot = host.querySelector<HTMLElement>(`[data-bridge="${bridge.id}"]`);
          if (!shot) return;
          const settled = at - (passed.length - row) * BRIDGE;
          gsap.set(shot, { autoAlpha: 0 });
          go(leaving, shot, bridge.move, settled - PASS);
          // What is fully covered is not painted.
          timeline.set(leaving, { visibility: "hidden" }, settled + 0.01);
          timeline.fromTo(
            within(shot, "[data-plate]"),
            { scale: 1.1 },
            { scale: 1.03, duration: BRIDGE + PASS * 2, ease: "none" },
            settled - PASS,
          );
          leaving = shot;
        });
        go(leaving, scene, STAGE_MOVES[stage.id], from);
        timeline.set(leaving, { visibility: "hidden" }, at + 0.01);
        // The words of the stage that ends leave as the camera starts to move, and their shade with them; the
        // shade of the stage reached comes up as the camera settles, the words after it.
        timeline.to(
          within(before, "[data-copy]"),
          { opacity: 0, duration: PASS * 0.24, ease: "power1.in" },
          first,
        );
        timeline.to(
          within(before, "[data-shade], [data-fg]"),
          { opacity: 0, duration: PASS * 0.3, ease: "power1.in" },
          first,
        );
        timeline.fromTo(
          within(scene, "[data-shade], [data-fg]"),
          { opacity: 0 },
          { opacity: 1, duration: PASS * 0.34, ease: "power1.out" },
          at - PASS * 0.34,
        );
        // The picture's layers move at their own speeds for as long as the screen is up.
        timeline.fromTo(
          within(scene, "[data-plate]"),
          { scale: scene.dataset.scene === "truck" ? 1.07 : 1.13 },
          { scale: 1.04, duration: length + PASS, ease: "none" },
          from,
        );
        timeline.fromTo(
          within(scene, "[data-fg]"),
          { xPercent: 16, yPercent: 6 },
          { xPercent: -14, yPercent: -2, duration: length + PASS, ease: "none" },
          from,
        );
        // Words: the kicker, the headline line by line out of its mask, the figure, the sentence. All of it is
        // in place by the stage's first rest.
        timeline.fromTo(
          within(scene, "[data-kicker]"),
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.14 },
          at - 0.12,
        );
        // One tween a line: a staggered tween leaves all but its first target unplaced until its turn comes.
        within(scene, "[data-line]").forEach((line, row) => {
          timeline.fromTo(
            line,
            { yPercent: 112 },
            { yPercent: 0, duration: 0.2, ease: "power3.out" },
            at - 0.08 + row * 0.05,
          );
        });
        // The figure runs up to its value once the stage is reached: on the clock, not on the scroll, so wherever
        // the scroll rests the figure shown is the real one. A figure too small to count is only shown.
        for (const figure of within(scene, "[data-count]")) {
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
                  duration: 0.9,
                  ease: "power2.out",
                  overwrite: true,
                  onUpdate: () => {
                    figure.textContent = String(Math.round(counter.value));
                  },
                  onComplete: () => {
                    figure.textContent = String(target);
                  },
                },
              );
            },
            [],
            at + 0.05,
          );
        }
        timeline.fromTo(
          within(scene, "[data-figure]"),
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.14 },
          at + 0.04,
        );
        within(scene, "[data-body]").forEach((sentence, row) => {
          timeline.fromTo(
            sentence,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.14 },
            at + 0.1 + row * 0.04,
          );
        });
      });

      // ---- the papers: the lens goes down the quote, the contract is laid over it and signed, then its plan
      const lens = host.querySelector<HTMLElement>("[data-lens]");
      const tilt = host.querySelector<HTMLElement>("[data-tilt]");
      const paper = (id: (typeof PAPERS)[number]["id"]) =>
        host.querySelector<HTMLElement>(`[data-paper="${id}"]`);
      const move = (to: Shot, at: number, duration: number, ease = "sine.inOut") => {
        timeline.to(lens, { ...lensAt(to), duration, ease }, at);
        timeline.to(tilt, { "--tilt": to.tilt, duration, ease }, at);
      };
      if (lens && tilt) {
        const P = PAPERS_AT;
        const beat = BEATS.papers;
        gsap.set(lens, lensAt(SHOTS.desk));
        gsap.set(tilt, { "--tilt": SHOTS.desk.tilt });
        const quote = paper("quote");
        const signed = paper("signed");
        const plan = paper("plan");
        const page = (sheet: HTMLElement | null) => sheet?.firstElementChild ?? null;
        gsap.set([signed, plan], { xPercent: 132, yPercent: 6, rotate: 7 });
        // The quote's sharp lines: its first rows as the stage arrives, then down to the total with the lens.
        timeline.fromTo(
          page(quote),
          { "--ft": downPage(PAPERS[0]!.sharp[0]), "--fb": downPage(PAPERS[0]!.sharp[1]) },
          { "--ft": downPage(QUOTE_LINES[0]), "--fb": downPage(QUOTE_LINES[1]), duration: 0.02 },
          P - PASS,
        );
        // In to the quote's lines as the stage arrives; then down the page to what is to pay, and the highlighter
        // crosses the total.
        move(SHOTS.quoteLines, P - 0.16, 0.44);
        move(SHOTS.quoteTotal, P + beat.lines + 0.06, 0.24);
        timeline.fromTo(
          page(quote),
          { "--ft": downPage(QUOTE_LINES[0]), "--fb": downPage(QUOTE_LINES[1]) },
          {
            "--ft": downPage(PAPERS[0]!.sharp[0]),
            "--fb": downPage(PAPERS[0]!.sharp[1]),
            duration: 0.24,
            ease: "sine.inOut",
            immediateRender: false,
          },
          P + beat.lines + 0.06,
        );
        const stroke = (sheet: HTMLElement | null, at: number) =>
          (sheet ? within(sheet, "[data-marked]") : []).forEach((marked, row) => {
            timeline.fromTo(
              marked,
              { clipPath: "inset(-10% 100% -10% 0%)" },
              { clipPath: "inset(-10% 0% -10% 0%)", duration: 0.06, ease: "power1.inOut" },
              at + row * 0.06,
            );
          });
        stroke(quote, P + beat.total - 0.1);
        // Back a little while the contract's last page is laid over the quote; then in to the signatures.
        move(SHOTS.turn, P + beat.total + 0.06, 0.12);
        timeline.to(
          signed,
          { xPercent: 0, yPercent: 0, rotate: -0.7, duration: 0.2, ease: "power3.out" },
          P + beat.total + 0.08,
        );
        move(SHOTS.signatures, P + beat.total + 0.18, 0.2);
        // The buyer signs with the code first, the seller after: each block lands like a stamp.
        (signed ? within(signed, "[data-pending]") : []).forEach((cover, row) => {
          timeline.fromTo(
            cover,
            { opacity: 1 },
            { opacity: 0, duration: 0.03, ease: "none" },
            P + beat.signed - 0.14 + row * 0.07,
          );
        });
        // The payment plan's page over that, and the two instalments marked.
        timeline.to(
          plan,
          { xPercent: 0, yPercent: 0, rotate: 0.9, duration: 0.2, ease: "power3.out" },
          P + beat.signed + 0.06,
        );
        move(SHOTS.plan, P + beat.signed + 0.06, 0.2);
        stroke(plan, P + beat.plan - 0.14);
      }

      // ---- the print stage: the proof and its sample cup come into focus; after approval, the plant, where the
      // cups arrive printed. How ink meets paper is not shown.
      const sample = scenes[3];
      if (sample) {
        const beat = BEATS.sample;
        // Only while the stage has a second picture (it has none since the press plate was withdrawn: it showed
        // a machine that does not exist; the cup former and the flexo press are to come).
        if (sample.querySelector("[data-plate-then]")) {
          timeline.to(
            within(sample, "[data-figure], [data-body]"),
            { opacity: 0, y: -12, duration: 0.1, ease: "power1.in", overwrite: false },
            SAMPLE + beat.proof + 0.1,
          );
          // Approved: the proof goes soft and the plant comes sharp out of it, one pull of the focus ring.
          timeline.fromTo(
            "[data-plate-then]",
            { opacity: 0, filter: "blur(14px)" },
            { opacity: 1, filter: "blur(0px)", duration: 0.34, ease: "sine.inOut" },
            SAMPLE + beat.proof + 0.12,
          );
          timeline.fromTo(
            within(sample, "[data-shade]"),
            { "--then": 0 },
            { "--then": 1, duration: 0.3, ease: "sine.inOut" },
            SAMPLE + beat.proof + 0.14,
          );
        }
      }
      // ---- the warehouse stage: the scanner's line crosses the label and the carton's code is there
      const scanAt = CARTONS + 0.3;
      timeline.fromTo(
        "[data-scan]",
        { top: "4%", opacity: 0.9 },
        { top: "96%", opacity: 0.9, duration: 0.22, ease: "none" },
        scanAt,
      );
      timeline.to("[data-scan]", { opacity: 0, duration: 0.03 }, scanAt + 0.22);
      timeline.fromTo(
        "[data-label-print]",
        { clipPath: "inset(0% 0% 100% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 0.22, ease: "none" },
        scanAt,
      );
      // ---- the dock: the lamps come on, and at the end the truck pulls away
      timeline.fromTo(
        truck,
        { lights: 0 },
        { lights: 1, duration: 0.16, ease: "power1.in", onUpdate: driveTruck },
        TRUCK + 0.3,
      );
      timeline.fromTo(
        truck,
        { away: 0 },
        { away: 1, duration: END - TRUCK - 0.84, ease: "none", onUpdate: driveTruck },
        TRUCK + 0.84,
      );
      // The photograph that stands in for it: its lamps come on at the same moment.
      timeline.fromTo(
        "[data-lamp]",
        { opacity: 0 },
        { opacity: 1, duration: 0.16, ease: "power1.in" },
        TRUCK + 0.3,
      );

      // ---- the rail: the line fills with the scroll, the stage being told is lit
      const rail = host.querySelector<HTMLElement>("[data-rail]");
      const fill = host.querySelector<HTMLElement>("[data-rail-fill]");
      timeline.fromTo(
        "[data-rail]",
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.16 },
        DESIGN - 0.3,
      );
      timeline.eventCallback("onUpdate", () => {
        const now = timeline.time();
        // Two stages before the dock, the model is fetched.
        if (now > SAMPLE) askForTruck();
        let stage = 0;
        while (stage < STAGES.length && now >= STARTS[stage + 1]! - PASS / 2) stage += 1;
        if (rail && rail.dataset.at !== String(stage)) rail.dataset.at = String(stage);
        if (fill) {
          const told = Math.max(1, Math.min(STAGES.length, stage));
          const from = STARTS[told]!;
          const part = Math.min(1, Math.max(0, (now - from) / (STARTS[told + 1]! - from)));
          fill.style.transform = `scaleX(${((told - 1 + part) / STAGES.length).toFixed(4)})`;
        }
      });
      // ---- the way out: the truck has left; the words and the rail retire and the dock sinks into the dark the
      // next section opens on, so no picture is cut off against another
      const last = scenes[scenes.length - 1];
      if (last) {
        timeline.to(
          within(last, "[data-copy]"),
          { opacity: 0, y: -24, duration: 0.16, ease: "power1.in" },
          END - 0.1,
        );
        // The truck gone, the camera goes on through the dock's open door into the dark of the building: the
        // section after it opens in there. The bollard passes the lens on the way.
        timeline.fromTo(
          frameOf(last),
          { scale: 1, transformOrigin: "88% 57%" },
          { scale: 3.4, duration: JOURNEY_EXIT, ease: "power2.in", immediateRender: false },
          END,
        );
        timeline.to(
          within(last, "[data-plate]"),
          { opacity: 0.05, duration: JOURNEY_EXIT * 0.42, ease: "sine.in" },
          END + JOURNEY_EXIT * 0.58,
        );
        timeline.to(
          within(last, "[data-fg]"),
          { xPercent: -90, opacity: 0, duration: JOURNEY_EXIT * 0.6, ease: "power1.in" },
          END,
        );
      }
      timeline.to("[data-rail]", { opacity: 0, y: 16, duration: 0.16, ease: "power1.in" }, END);
      timeline.set({}, {}, JOURNEY_SPAN);
    }, host);
    // Pictures and fonts arriving change heights above and below: measure again once the page has settled.
    const settle = window.setTimeout(() => ScrollTrigger.refresh(), 600);
    return () => {
      gone = true;
      watcher.disconnect();
      window.clearTimeout(settle);
      truckScene.current?.dispose();
      truckScene.current = null;
      context.revert();
      delete host.dataset.live;
      fed.current = 0;
      paint.current();
      setLive(false);
    };
  }, []);

  return (
    <section
      ref={root}
      className={css.journey}
      data-live={live}
      data-span={JOURNEY_SPAN}
      aria-label="Từ tệp thiết kế đến chuyến xe"
    >
      <div className={css.stage}>
        <div data-scene="hero" className={cn(css.scene, css.hero)}>
          <Plate id="P0" />
          <div className={css.shade} />
          <div data-copy className={css.opening}>
            <h1 className={css.headline}>
              {["Ly và túi kraft", "in theo thiết kế", "của bạn"].map((line) => (
                <span key={line} className={css.mask}>
                  <span data-line>{line}</span>
                </span>
              ))}
            </h1>
            <p data-body className={css.lede}>
              Ly giấy, ly nhựa PET, PP và túi kraft, in tại xưởng của công ty, bán theo thùng cho
              doanh nghiệp. Ký hợp đồng, trả tiền theo đợt bằng chuyển khoản, giao nguyên xe.
            </p>
            <div data-body className={css.heroRow}>
              <ShopNameField />
            </div>
            <div data-body className={cn(css.heroRow, "flex flex-wrap items-center gap-3")}>
              <QuoteLink className={cn(button, css.primary)}>Yêu cầu báo giá</QuoteLink>
              <Link href={LANDING_LINKS.process} className={cn(button, css.secondary)}>
                Xem quy trình đặt in
              </Link>
            </div>
            <p data-body className={css.small}>
              Mỗi hợp đồng có {LANDING_FACTS.freeSampleRounds} vòng mẫu in miễn phí. Hình xem trước
              để tham khảo, màu in thật có thể khác trên màn hình.
            </p>
          </div>
        </div>
        {STAGES.map((stage, index) => (
          <Fragment key={stage.id}>
            {/* The places the camera passes on its way to this stage: pictures only, and only in the live stage. */}
            {BRIDGES.filter((bridge) => bridge.before === stage.id).map((bridge) => (
              <div
                key={bridge.id}
                data-bridge={bridge.id}
                aria-hidden
                className={cn(css.scene, css.bridge)}
              >
                <div data-frame className={css.plateFrame}>
                  <div data-plate className={css.plateBox}>
                    <Image
                      src={bridge.src}
                      alt=""
                      width={1672}
                      height={941}
                      sizes="100vw"
                      className={css.plate}
                    />
                  </div>
                </div>
              </div>
            ))}
            <StageScreen
              stage={stage}
              index={index}
              ink={ink}
              name={printedName}
              methods={methods}
            />
          </Fragment>
        ))}
        {/* The cup of the opening screen and the design stage; there its band comes off and lies flat beside it. */}
        <div ref={cup} className={css.cup}>
          <span className={css.cupShadow} />
          <div className={css.cupBody}>
            <canvas
              ref={printed}
              width={800}
              height={1000}
              role="img"
              aria-label="Chiếc ly giấy mang tên quán bạn vừa gõ"
            />
          </div>
          <canvas
            ref={unrolled}
            aria-hidden
            className={css.unrolled}
            style={{ width: share(UNROLL_REACH.width), height: share(UNROLL_REACH.height) }}
          />
          <p data-flat-note className={css.flatNote}>
            Khuôn in trải phẳng
            {flatArea ? (
              <span>
                {flatArea.widthMm.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ×{" "}
                {flatArea.heightMm.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} mm
              </span>
            ) : null}
          </p>
        </div>
        <div aria-hidden className={css.vignette} />
        <div className={css.grain} />
        <ol data-rail data-at="0" className={css.rail}>
          <li aria-hidden className={css.railLine}>
            <span data-rail-fill />
          </li>
          {STAGES.map((stage, index) => (
            <li key={stage.id} data-step={index + 1}>
              {stage.rail}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
