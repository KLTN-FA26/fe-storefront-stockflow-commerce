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
import { PROOF_CUPS } from "./plate-print";
import { PlatePrint, ProofSheet } from "./proof-sheet";

import { createBandStage, type BandStage } from "./band-stage";
import { drawCupComposite } from "./cup-composite";
import css from "./journey.module.css";
import { EDGE_OFFSET, mountTravel, type Travel } from "./travel";
import { CARTON_SCALE, mountAisle, type Aisle } from "./aisle";
import {
  BEATS,
  CUP_MARKS,
  CUP_SIZE_DRAWN,
  JOURNEY_SPAN,
  PASSES,
  AISLE_REST,
  restFor,
  STAGES,
  STARTS,
  type Stage,
} from "./stages";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** Whether the browser can draw the band as a sheet and the cut in the lens; asked once. */
let sheetable: boolean | null = null;
const canDrawSheet = () =>
  (sheetable ??= Boolean(document.createElement("canvas").getContext("webgl2")));
const share = (value: number) => `${value * 100}%`;

const millimetres = (value: number) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

const button =
  "inline-flex h-12 items-center justify-center rounded-[var(--r-md)] px-6 text-base font-semibold transition-colors";

/**
 * The picture behind a screen and whatever stands in it. The box keeps the photograph's 16:9 shape and covers the
 * screen, so a thing placed in shares of the box stays on the same spot of the photograph at any window size, and
 * moves with it when the timeline pushes in. What is printed
 * on things in the photograph (`under`) lies right over it.
 */
function Plate({
  id,
  under,
  lens = false,
  children,
}: {
  id: LandingAssetId;
  under?: React.ReactNode;
  /** The picture is looked at through a lens that moves over it (`SHOTS`), not just pushed in. */
  lens?: boolean;
  children?: React.ReactNode;
}) {
  const asset = LANDING_ASSETS[id];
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
        lens={stage.id === "papers"}
        under={
          stage.id === "sample" ? (
            <>
              <ProofSheet ink={ink} name={name} />
              <PlatePrint cups={PROOF_CUPS} ink={ink} name={name} />
            </>
          ) : null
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
 * proof on the light table, the way down the warehouse's aisle, the carton's code under the scanner, the truck leaving the dock.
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
  /** The band as a sheet of paper over the cup's photograph, once the journey runs and WebGL is there. */
  const sheet = useRef<HTMLCanvasElement>(null);
  const dims = useRef<SVGSVGElement>(null);
  const band = useRef<BandStage | null>(null);
  /** Where the first leg is drawn (travel.ts), and the blur of the swings after it. */
  const optics = useRef<HTMLCanvasElement>(null);
  const floor = useRef<HTMLCanvasElement>(null);
  const whip = useRef<SVGFEGaussianBlurElement>(null);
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
      if (now.photo && now.ink && band.current?.mount(now.photo)) {
        // The sheet carries the print; the picture under it is the bare cup.
        band.current.setLook(now.ink, now.name);
        if (printed.current)
          drawCupComposite(printed.current, { photo: now.photo, ink: "", text: "" });
        return;
      }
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
      const top = frame.offsetTop - frame.offsetHeight / 2;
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
    let papersAsked = false;
    let sheetWasUp = true;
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
    const drawn = !canDrawSheet();
    host.dataset.band = drawn ? "drawn" : "sheet";
    const direct =
      cup.current && sheet.current
        ? createBandStage({
            stage: host.firstElementChild as HTMLElement,
            cup: cup.current,
            canvas: sheet.current,
            dims: dims.current,
            flatArea,
            bench: host.querySelector<HTMLElement>('[data-scene="sample"] [data-plate]'),
            start: CUP_MARKS[0],
          })
        : null;
    band.current = direct;
    // The first leg. Until its pictures are here (or without WebGL) the second picture simply dissolves in.
    const leg = { done: 0 };
    let travel: Travel | null = null;
    const drawTravel = () => {
      const canvas = optics.current;
      if (!travel || !canvas) return;
      const p = leg.done;
      canvas.style.visibility = p > 0 ? "visible" : "hidden";
      // Sets off and arrives without a jerk; the shutter takes in what the camera's speed at that moment gives it.
      if (p > 0)
        travel.draw({
          way: p * p * p * (p * (p * 6 - 15) + 10),
          shutter: 30 * p * p * (1 - p) * (1 - p) * 0.05,
        });
    };
    if (!drawn && optics.current)
      void mountTravel(
        optics.current,
        LANDING_ASSETS.P0.src,
        LANDING_ASSETS.P1.src,
        () => gone,
      ).then((made) => {
        if (gone) return made?.dispose();
        travel = made;
        drawTravel();
      });
    // The long leg, down the warehouse's aisle (aisle.ts); its pictures are fetched once the scroll has begun.
    const trip = { ahead: 0, close: 0 };
    let aisle: Aisle | null = null;
    let aisleAsked = false;
    const drawAisle = () => {
      if (!aisle) return;
      // Sets off and arrives without a jerk; the shutter takes in what the camera's speed then gives it.
      const eased = (p: number) => p * p * p * (p * (p * 6 - 15) + 10);
      const open = (p: number, most: number) => 30 * p * p * (1 - p) * (1 - p) * most;
      aisle.draw({
        ahead: eased(trip.ahead),
        aheadOpen: open(trip.ahead, 0.022),
        close: eased(trip.close),
        closeOpen: open(trip.close, 0.03),
      });
    };
    const askForAisle = () => {
      const canvas = floor.current;
      if (aisleAsked || drawn || !canvas) return;
      aisleAsked = true;
      void mountAisle(canvas, () => gone).then((made) => {
        if (gone) return made?.dispose();
        aisle = made;
        if (!made) return;
        drawAisle();
        canvas.style.visibility = "visible";
      });
    };
    const moved: HTMLElement[] = [];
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
            duration: { min: 0.4, max: 2.6 },
            delay: 0.14,
            ease: "power2.inOut",
            inertia: false,
          },
        },
      });
      const [, DESIGN, PAPERS_AT, SAMPLE, CARTONS, TRUCK, END] = STARTS;

      // ---- the opening screen: its words come in by themselves, in the stylesheet; the scroll only takes them away
      const hero = scenes[0]!;
      // ---- first leg, from the counter to the design desk: a tracking shot along one table top, out of the cafe,
      // past the wall and into the office. The cup goes along in frame and is let fall back to its place at the desk.
      const cut = DESIGN - PASSES[1];
      within(hero, "[data-line]").forEach((line, row) => {
        timeline.fromTo(
          line,
          { yPercent: 0 },
          { yPercent: -140, duration: 0.2, ease: "power2.in", immediateRender: false },
          cut + 0.04 + row * 0.03,
        );
      });
      timeline.fromTo(
        within(hero, "[data-body]"),
        { opacity: 1, y: 0 },
        {
          opacity: 0,
          y: -18,
          duration: 0.18,
          stagger: 0.025,
          ease: "power1.in",
          immediateRender: false,
        },
        cut + 0.06,
      );
      // One dolly in, through the cut and out the other side.
      timeline.fromTo(
        within(hero, "[data-plate]"),
        { scale: 1.03 },
        { scale: 1.15, duration: DESIGN, ease: "sine.in" },
        0,
      );
      timeline.to(leg, { done: 1, duration: PASSES[1] - 0.1, ease: "none" }, cut);
      if (direct) {
        const { show } = direct;
        gsap.set(cup.current, { opacity: 1 });
        timeline.to(
          show,
          {
            mx: CUP_MARKS[1].x,
            my: CUP_MARKS[1].y,
            size: drawn ? CUP_SIZE_DRAWN : CUP_MARKS[1].size,
            duration: 0.92,
            ease: "sine.inOut",
          },
          cut + 0.22,
        );
        // Half a turn on the way: the name goes out of sight and the band's other name comes round to the front.
        timeline.to(show, { turn: 0.25, duration: 1.05, ease: "sine.inOut" }, cut + 0.12);

        // ---- at the desk: the band opens from its seam, comes off the cup and hangs flat; a light goes along it
        // and leaves the safe area's line behind; its width and height are drawn
        const peel = DESIGN + BEATS.design.words + 0.02;
        timeline.to(show, { open: 1, duration: 0.52, ease: "sine.inOut" }, peel);
        timeline.to(show, { place: 1, duration: 0.48, ease: "sine.inOut" }, peel + 0.08);
        timeline.to(show, { check: 1, duration: 0.28, ease: "sine.inOut" }, peel + 0.42);
        timeline.to(show, { dims: 1, duration: 0.18, ease: "sine.out" }, peel + 0.52);

        // ---- second leg, from the desk to the papers: the camera tilts down over the desk to look straight at it. It swings from
        // the desk's edge to its top; the room goes up past it. The sheet stays
        // in frame, sharp, comes down on the desk that arrives, and is drawn aside: the quote is what was under it.
        const swing = PAPERS_AT - PASSES[2];
        timeline.to(show, { swing: 1, duration: PASSES[2] * 0.86, ease: "power1.inOut" }, swing);
        timeline.to(show, { desk: 1, duration: 0.56, ease: "sine.inOut" }, swing + 0.26);
        timeline.to(show, { off: 1, duration: 0.46, ease: "sine.in" }, PAPERS_AT - 0.16);
        if (drawn)
          timeline.fromTo(
            "[data-flat-note]",
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.1 },
            peel + 0.52,
          );
        direct.render();
      }
      /**
       * One swing of the camera between two pictures: they are one strip going past the lens, `way` it goes, the
       * second lapped over the first; the seam is out of the frame while the speed can still hide it. The blur is
       * the swing's own speed: none at rest, most where it goes fastest.
       */
      const swingTo = (
        from: readonly HTMLElement[],
        into: readonly HTMLElement[],
        way: "up" | "down" | "left",
        at: number,
        duration: number,
      ) => {
        const reel = { at: 0 };
        const axis = way === "left" ? "X" : "Y";
        const sign = way === "down" ? -1 : 1;
        for (const layer of into)
          layer.style.setProperty("--lap-to", { up: "180deg", down: "0deg", left: "90deg" }[way]);
        const place = (parked = false) => {
          const moving = reel.at > 0.002 && reel.at < 0.998;
          const rest = 1 - reel.at;
          const speed = Math.sin(Math.PI * reel.at) ** 1.4;
          const filter = moving && speed > 0.01 ? "url(#journey-whip)" : "";
          if (moving)
            whip.current?.setAttribute(
              "stdDeviation",
              axis === "X" ? `${(speed * 58).toFixed(1)} 0` : `0 ${(speed * 52).toFixed(1)}`,
            );
          // Parked before the start, only what is still to come is touched: the first may be the last swing's second.
          for (const layer of parked ? [] : from) {
            layer.style.transform = moving ? `translate${axis}(${-sign * reel.at * 100}%)` : "";
            layer.style.filter = filter;
            if (!layer.dataset.scene) layer.style.visibility = reel.at > 0.92 ? "hidden" : "";
          }
          for (const layer of into) {
            layer.style.transform =
              rest > 0.002 ? `translate${axis}(${sign * rest ** 1.8 * 102}%)` : "";
            layer.style.setProperty("--lap", String(Math.min(1, rest * 16)));
            layer.style.filter = filter;
          }
        };
        moved.push(...from, ...into);
        place(true);
        timeline.fromTo(
          reel,
          { at: 0 },
          {
            at: 1,
            duration,
            ease: "power2.inOut",
            onUpdate: () => place(),
            immediateRender: false,
          },
          at,
        );
      };
      const [, atDesk, onPaper, atPlant, atStore, atDock] = scenes;
      const cupLayer = host.querySelector<HTMLElement>("[data-cup-layer]");
      const aisleLayer = host.querySelector<HTMLElement>("[data-aisle]");
      if (atDesk && onPaper && atPlant && atStore && atDock && cupLayer && aisleLayer) {
        swingTo([atDesk, cupLayer], [onPaper], "up", PAPERS_AT - PASSES[2], PASSES[2] * 0.86);

        // ---- third leg, from the papers to the plant's bench: the camera turns right, after the sheet that was drawn
        // aside there, finds it again and follows it down onto the light table, where it is the proof.
        swingTo([onPaper], [atPlant], "left", SAMPLE - PASSES[3], PASSES[3] * 0.86);
        if (direct) {
          const { show } = direct;
          timeline.to(
            show,
            { bench: 1, duration: PASSES[3] * 0.94, ease: "sine.inOut" },
            SAMPLE - PASSES[3],
          );
          timeline.to(show, { left: 1, duration: 0.1, ease: "none" }, SAMPLE - 0.02);
          timeline.fromTo(
            within(atPlant, "[data-proof]"),
            { opacity: 0 },
            { opacity: 1, duration: 0.08, ease: "none" },
            SAMPLE - 0.04,
          );
        }

        // ---- fourth leg: the camera looks up from the bench and is between the racks, already going; it goes down
        // the aisle and stands there, then turns to one bay and goes up to a carton: the one that is scanned.
        const away = CARTONS - PASSES[4];
        swingTo([atPlant], [aisleLayer], "down", away, 0.72);
        timeline.set(aisleLayer, { visibility: "visible" }, away - 0.4);
        timeline.fromTo(
          trip,
          { ahead: 0 },
          { ahead: 1, duration: AISLE_REST - 0.04 - (away + 0.16), ease: "none" },
          away + 0.16,
        );
        const place = within(aisleLayer, "[data-line]");
        const shade = within(aisleLayer, "[data-shade]");
        timeline.fromTo(
          place,
          { yPercent: 112 },
          { yPercent: 0, duration: 0.2, ease: "power3.out" },
          AISLE_REST - 0.24,
        );
        timeline.fromTo(
          shade,
          { opacity: 0 },
          { opacity: 1, duration: 0.3, ease: "sine.inOut" },
          AISLE_REST - 0.34,
        );
        timeline.fromTo(
          place,
          { yPercent: 0 },
          { yPercent: -140, duration: 0.16, ease: "power2.in", immediateRender: false },
          AISLE_REST + 0.08,
        );
        timeline.to(shade, { opacity: 0, duration: 0.24, ease: "sine.inOut" }, AISLE_REST + 0.1);
        if (drawn) swingTo([aisleLayer], [atStore], "left", CARTONS - 0.7, 0.62);
        else
          timeline.fromTo(
            trip,
            { close: 0 },
            { close: 1, duration: CARTONS - 0.1 - (AISLE_REST + 0.06), ease: "none" },
            AISLE_REST + 0.06,
          );
        timeline.set(aisleLayer, { visibility: "hidden" }, CARTONS + 0.02);
        // ---- and on round to the dock
        swingTo([atStore], [atDock], "left", TRUCK - PASSES[5], PASSES[5] * 0.9);
      }

      // ---- every stage: its pass in, its picture's drift, its words
      scenes.slice(1).forEach((scene, offset) => {
        const index = offset + 1;
        const at = STARTS[index]!;
        const next = STARTS[index + 1]!;
        const pass = PASSES[index]!;
        const length = next - at;
        const design = scene.dataset.scene === "design";
        // On the bench the sheet is put down first: the headline stands over where it lands.
        const words = scene.dataset.scene === "sample" ? at + 0.1 : at;
        const arrives = scene.dataset.scene === "cartons" && !drawn;
        const before = scenes[index - 1]!;
        gsap.set(scene, { "--w": 1, visibility: "hidden" });
        if (design || arrives) {
          // The camera's leg ends on this very picture; it takes over from an identical frame.
          timeline.set(scene, { visibility: "visible" }, at - 0.1);
          timeline.fromTo(
            scene,
            { opacity: 0 },
            { opacity: 1, duration: 0.08, ease: "none" },
            at - 0.1,
          );
        } else {
          // What a swing brings in waits outside the frame from a while before, so the swing starts with its pictures
          // already in the graphics memory.
          timeline.set(scene, { visibility: "visible" }, at - pass - 0.5);
        }
        // What is fully covered is not painted.
        timeline.set(before, { visibility: "hidden" }, at + 0.01);
        // The picture's layers move at their own speeds for as long as the screen is up.
        timeline.fromTo(
          within(scene, "[data-plate]"),
          {
            scale: design
              ? 1.15
              : arrives
                ? CARTON_SCALE
                : scene.dataset.scene === "truck"
                  ? 1.06
                  : 1.12,
          },
          {
            scale: design ? 1.12 : 1.01,
            duration: design || arrives ? length : length + pass,
            ease: "none",
          },
          design ? at : arrives ? at - 0.02 : at - pass,
        );
        if (design)
          // The table's edge stays on the line the way here kept it on.
          gsap.set(within(scene, "[data-plate]"), { yPercent: -EDGE_OFFSET * 115 });
        timeline.fromTo(
          within(scene, "[data-fg]"),
          { xPercent: 16, yPercent: 6 },
          { xPercent: -14, yPercent: -2, duration: length + pass, ease: "none" },
          at - pass,
        );
        if (design)
          timeline.fromTo(
            within(scene, "[data-fg]"),
            { opacity: 0 },
            { opacity: 0.6, duration: 0.3, ease: "sine.inOut" },
            at,
          );
        // Words: the kicker, the headline line by line out of its mask, the figure, the sentence. All of it is
        // in place by the stage's first rest.
        timeline.fromTo(
          within(scene, "[data-kicker]"),
          { opacity: 0, y: 14 },
          { opacity: 1, y: 0, duration: 0.14 },
          words - 0.12,
        );
        // One tween a line: a staggered tween leaves all but its first target unplaced until its turn comes.
        within(scene, "[data-line]").forEach((line, row) => {
          timeline.fromTo(
            line,
            { yPercent: 112 },
            { yPercent: 0, duration: 0.2, ease: "power3.out" },
            words - 0.08 + row * 0.05,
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
          words + 0.04,
        );
        within(scene, "[data-body]").forEach((sentence, row) => {
          timeline.fromTo(
            sentence,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.14 },
            words + 0.1 + row * 0.04,
          );
        });
        // The words stay until the next stage's pass is over them.
        if (index < scenes.length - 1) {
          const over = PASSES[index + 1]!;
          timeline.to(
            within(scene, "[data-copy]"),
            { opacity: 0, duration: 0.16, ease: "power1.in" },
            next - over + 0.02,
          );
        }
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
        // The lens is still turning down when the desk comes into frame.
        gsap.set(lens, lensAt(SHOTS.arrive));
        gsap.set(tilt, { "--tilt": SHOTS.arrive.tilt });
        move(SHOTS.desk, P - PASSES[2] * 0.6, PASSES[2] * 0.42);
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
          P - PASSES[2],
        );
        // In to the quote's lines as the stage arrives; then down the page to what is to pay, and the highlighter
        // crosses the total.
        move(SHOTS.quoteLines, P - 0.16, 0.4);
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

      if (atStore && !drawn)
        timeline.fromTo(
          within(atStore, "[data-shade]"),
          { opacity: 0 },
          { opacity: 1, duration: 0.24, ease: "sine.inOut" },
          CARTONS - 0.02,
        );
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
        if (now <= DESIGN) drawTravel();
        // Once more after it is over: a fast scroll jumps past the moment the sheet is put away.
        const sheetUp = now < SAMPLE + 0.3;
        if (direct && (sheetUp || sheetWasUp)) {
          sheetWasUp = sheetUp;
          fed.current = direct.show.open;
          direct.render();
          if (drawn) paint.current();
        }
        if (now > CARTONS - PASSES[4] - 0.4 && now < CARTONS + 0.05) drawAisle();
        // Fetched while the camera stands (below); here only for a scroll that never stops.
        if (now > SAMPLE) askForAisle();
        if (now > CARTONS) askForTruck();
        if (now > 0.02 && !papersAsked) {
          papersAsked = true;
          for (const image of host.querySelectorAll<HTMLImageElement>(
            '[data-scene="papers"] img, [data-scene="sample"] img, [data-scene="cartons"] img',
          )) {
            image.loading = "eager";
            image.decode().catch(() => undefined);
          }
        }
        let stage = 0;
        while (stage < STAGES.length && now >= STARTS[stage + 1]! - PASSES[stage + 1]! / 2)
          stage += 1;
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
        timeline.to(
          within(last, "[data-plate]"),
          { opacity: 0.1, duration: 0.34, ease: "sine.inOut" },
          END,
        );
      }
      timeline.to("[data-rail]", { opacity: 0, y: 16, duration: 0.16, ease: "power1.in" }, END);
      timeline.set({}, {}, JOURNEY_SPAN);
    }, host);
    // Shaders and the truck's model take the browser's whole attention for a moment, so they are got ready while the
    // picture stands still: some time after the scroll has stopped and the picture has caught up with it.
    let quiet = 0;
    const onStart = () => window.clearTimeout(quiet);
    const onStop = () => {
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => {
        const at = window.scrollY - host.offsetTop;
        if (at < window.innerHeight * 0.3) return;
        if (!aisleAsked) askForAisle();
        else askForTruck();
      }, 1200);
    };
    ScrollTrigger.addEventListener("scrollStart", onStart);
    ScrollTrigger.addEventListener("scrollEnd", onStop);
    // The photograph may have arrived before the journey was set up.
    paint.current();
    // Pictures and fonts arriving change heights above and below: measure again once the page has settled.
    const settle = window.setTimeout(() => ScrollTrigger.refresh(), 600);
    return () => {
      gone = true;
      watcher.disconnect();
      window.clearTimeout(settle);
      window.clearTimeout(quiet);
      ScrollTrigger.removeEventListener("scrollStart", onStart);
      ScrollTrigger.removeEventListener("scrollEnd", onStop);
      truckScene.current?.dispose();
      truckScene.current = null;
      context.revert();
      for (const layer of moved) {
        layer.style.transform = "";
        layer.style.filter = "";
        layer.style.visibility = "";
      }
      band.current = null;
      direct?.dispose();
      travel?.dispose();
      aisle?.dispose();
      delete host.dataset.band;
      delete host.dataset.live;
      fed.current = 0;
      paint.current();
      setLive(false);
    };
  }, [flatArea]);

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
          <Plate id="P0">
            <canvas ref={optics} aria-hidden className={css.optics} />
          </Plate>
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
            {stage.id === "cartons" ? (
              <div data-aisle className={cn(css.scene, css.aisle)}>
                <Plate id="P4">
                  <canvas ref={floor} aria-hidden className={css.optics} />
                </Plate>
                <div data-shade className={css.shade} />
                <p className={css.placeName}>
                  <span className={css.mask}>
                    <span data-line>Kho thành phẩm</span>
                  </span>
                </p>
              </div>
            ) : null}
            <StageScreen
              stage={stage}
              index={index}
              ink={ink}
              name={printedName}
              methods={methods}
            />
          </Fragment>
        ))}
        {/* The cup of the opening screen and the design stage; there its band comes off and hangs flat beside it. */}
        <div data-cup-layer className={css.cupLayer}>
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
                  {millimetres(flatArea.widthMm)} × {millimetres(flatArea.heightMm)} mm
                </span>
              ) : null}
            </p>
          </div>
        </div>
        <canvas ref={sheet} aria-hidden className={css.sheet} />
        <svg ref={dims} aria-hidden className={css.dims}>
          <defs>
            <filter
              id="journey-whip"
              x="-10%"
              y="-12%"
              width="120%"
              height="124%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur ref={whip} stdDeviation="0 0" />
            </filter>
          </defs>
          <path data-dim="across" />
          <path data-dim="upright" />
          <text data-dim-text="across" textAnchor="middle">
            {flatArea ? `${millimetres(flatArea.widthMm)} mm` : "Khuôn in trải phẳng"}
          </text>
          <text data-dim-text="upright" textAnchor="middle" dominantBaseline="middle">
            {flatArea ? `${millimetres(flatArea.heightMm)} mm` : ""}
          </text>
        </svg>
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
