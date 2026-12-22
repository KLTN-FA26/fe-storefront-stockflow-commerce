"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { BRAND } from "@/constants/brand";
import { cn } from "@/lib/cn";

import { LANDING_ASSETS, PRINT_ZONES, type LandingAssetId } from "../data/landing-assets";
import { LANDING_FACTS, LANDING_LINKS } from "../data/landing-facts";
import { QuoteLink, ShopNameField } from "../hero-controls";
import { useShopName } from "../shop-name";
import { FlatTemplate, type FlatArea } from "./flat-template";
import { Papers } from "./papers";
import type { TruckScene, TruckState } from "./truck-scene";
import { ProofSheet } from "./proof-sheet";

import { drawCupComposite } from "./cup-composite";
import css from "./journey.module.css";
import { CUP_MARKS, STAGES, type Stage } from "./stages";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** How each screen is uncovered, as the `inset()` it opens from: right, left, the middle, below, above, right. */
const WIPES = [
  "inset(0% 0% 0% 0%)",
  "inset(0% 0% 0% 100%)",
  "inset(0% 100% 0% 0%)",
  "inset(50% 50% 50% 50%)",
  "inset(100% 0% 0% 0%)",
  "inset(0% 0% 0% 100%)",
] as const;
const OPEN = "inset(0% 0% 0% 0%)";
const share = (value: number) => `${value * 100}%`;

/** The place painted behind a screen until its photograph is supplied (see `places.ts`). */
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
  children,
}: {
  id: LandingAssetId;
  then?: LandingAssetId | undefined;
  under?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const asset = LANDING_ASSETS[id];
  const next = then ? LANDING_ASSETS[then] : null;
  if (!asset.ready) return null;
  return (
    <div className={css.plateFrame}>
      <div data-plate className={css.plateBox}>
        <Image
          src={asset.src}
          alt=""
          width={asset.width}
          height={asset.height}
          sizes="100vw"
          className={css.plate}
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
        {children}
      </div>
    </div>
  );
}

/** A cut-out laid over the plate, when its file is supplied. */
/** The truck's model, and the moment of the journey its download starts (the dock is stage 5). */
const TRUCK_MODEL_SRC = "/landing/3d/truck.glb";
const TRUCK_LOAD_FROM = 3.3;
/** How long, in stages, the journey takes to leave after the last one. */
const JOURNEY_EXIT = 0.32;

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
  flatArea,
}: {
  stage: Stage;
  index: number;
  ink: string;
  name: string;
  /** The print methods' names from the print configuration, when it answered. */
  methods: readonly string[];
  flatArea: FlatArea | null;
}) {
  return (
    <article data-scene={stage.id} data-words={stage.words} className={css.scene}>
      <Plate
        id={stage.plate}
        then={stage.plateThen}
        under={stage.id === "sample" ? <ProofSheet ink={ink} name={name} /> : null}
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
      <div className={css.shade} />
      {stage.id === "design" ? <FlatTemplate ink={ink} name={name} area={flatArea} /> : null}
      {stage.id === "sample" && methods.length > 0 ? (
        <p data-note className={cn(css.note, css.methods)}>
          {methods.join(" · ")}
        </p>
      ) : null}
      <div data-copy className={css.words}>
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
        <p data-figure className={css.figure}>
          <strong data-count={stage.figure.value}>{stage.figure.value}</strong>
          <span>{stage.figure.unit}</span>
          <small>{stage.figure.label}</small>
        </p>
        <p data-body className={css.body}>
          {stage.body}
        </p>
        {stage.id === "truck" ? (
          <Link data-body href={LANDING_LINKS.process} className={css.link}>
            Xem đủ quy trình và thời hạn
          </Link>
        ) : null}
      </div>
    </article>
  );
}

/**
 * Sections 1 and 2 of the home page: the opening screen and the five stages of an order, told with photographs.
 * As served, and for a visitor who asked for less motion, the screens are stacked and complete. Otherwise they are
 * laid over one another in a sticky stage and one scrubbed timeline uncovers each in turn, moves its picture's layers
 * at different speeds, reveals its words line by line and carries the cup - with the visitor's shop name bent round
 * it - from screen to screen.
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
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (!LANDING_ASSETS.C1.ready) return;
    const image = new window.Image();
    image.onload = () => setPhoto(image);
    image.src = LANDING_ASSETS.C1.src;
  }, []);

  // The cup is redrawn when the name or the colour changes; the closing section gets a copy once typing rests.
  useEffect(() => {
    const canvas = printed.current;
    if (!canvas || !ink) return;
    drawCupComposite(canvas, { photo, ink, text: name });
    const timer = window.setTimeout(() => setCupShot(canvas.toDataURL("image/webp", 0.9)), 400);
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
    // A stage without a foreground or a note has nothing to tween there; that is not worth a warning.
    gsap.config({ nullTargetWarn: false });
    setLive(true);
    // What the scroll asks of the 3D truck; kept here so the scene, which arrives late, starts from it.
    const truck: TruckState = { push: 0, lights: 0, away: 0 };
    const driveTruck = () => truckScene.current?.set(truck);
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
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });

      // The opening screen plays once on arrival; the scroll only takes it away.
      gsap.from(within(scenes[0]!, "[data-line]"), {
        yPercent: 110,
        duration: 0.9,
        stagger: 0.09,
        ease: "power3.out",
      });
      gsap.from(within(scenes[0]!, "[data-body]"), {
        opacity: 0,
        y: 18,
        duration: 0.7,
        delay: 0.35,
        stagger: 0.08,
      });
      timeline.to(
        within(scenes[0]!, "[data-copy]"),
        { opacity: 0, y: -48, duration: 0.2, ease: "power1.in" },
        0.62,
      );
      timeline.fromTo(
        within(scenes[0]!, "[data-plate]"),
        { scale: 1.04 },
        { scale: 1.16, duration: 1, ease: "none" },
        0,
      );

      const mark = (index: number) => {
        const at = CUP_MARKS[index]!;
        return {
          left: share(at.x),
          top: share(at.y),
          scale: at.size,
          opacity: at.opacity,
          filter: `blur(${at.blur}px)`,
        };
      };
      gsap.set(cup.current, { ...mark(0), xPercent: -50, yPercent: -50 });
      // The entrance only moves the cup: its opacity belongs to the scrubbed timeline.
      gsap.from(cup.current, { yPercent: -44, duration: 1, ease: "power3.out" });

      scenes.slice(1).forEach((scene, offset) => {
        const index = offset + 1;
        const at = index;
        const side = scene.dataset.words;
        const from =
          side === "right"
            ? { x: 64 }
            : side === "low"
              ? { y: 56 }
              : side === "top"
                ? { y: -56 }
                : { x: -64 };
        gsap.set(scene, { clipPath: WIPES[index] ?? OPEN, visibility: "visible" });
        timeline.to(scene, { clipPath: OPEN, duration: 0.22, ease: "power2.inOut" }, at - 0.2);
        timeline.to(
          cup.current,
          { ...mark(index), duration: 0.3, ease: "power2.inOut" },
          at - 0.22,
        );
        // The picture's layers move at their own speeds for as long as the screen is up.
        timeline.fromTo(
          within(scene, "[data-plate]"),
          { scale: 1.18, yPercent: -1.5 },
          { scale: 1.03, yPercent: 1.5, duration: 1.2, ease: "none" },
          at - 0.2,
        );
        timeline.fromTo(
          within(scene, "[data-fg]"),
          { xPercent: 14, yPercent: 6 },
          { xPercent: -16, yPercent: -2, duration: 1.2, ease: "none" },
          at - 0.2,
        );
        // Words: the kicker, the headline line by line out of its mask, the figure counting, the sentence.
        timeline.fromTo(
          within(scene, "[data-kicker]"),
          { opacity: 0, ...from },
          { opacity: 1, x: 0, y: 0, duration: 0.14 },
          at - 0.04,
        );
        timeline.fromTo(
          within(scene, "[data-line]"),
          { yPercent: 112 },
          { yPercent: 0, duration: 0.18, stagger: 0.05, ease: "power3.out" },
          at,
        );
        for (const figure of within(scene, "[data-count]")) {
          const target = Number(figure.dataset.count);
          const counter = { value: 0 };
          timeline.to(
            counter,
            {
              value: target,
              duration: 0.26,
              ease: "power1.out",
              onUpdate: () => {
                figure.textContent = String(Math.round(counter.value));
              },
            },
            at + 0.1,
          );
        }
        timeline.fromTo(
          within(scene, "[data-figure]"),
          { opacity: 0, ...from },
          { opacity: 1, x: 0, y: 0, duration: 0.16 },
          at + 0.08,
        );
        timeline.fromTo(
          within(scene, "[data-body]"),
          { opacity: 0, ...from },
          { opacity: 1, x: 0, y: 0, duration: 0.16, stagger: 0.04 },
          at + 0.16,
        );
        timeline.fromTo(
          within(scene, "[data-note]"),
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.1, stagger: 0.08 },
          at + 0.38,
        );
        if (index < scenes.length - 1) {
          timeline.to(
            within(scene, "[data-copy], [data-note]"),
            { opacity: 0, duration: 0.1, ease: "power1.in" },
            at + 0.74,
          );
        }
      });

      // What only one screen has.
      // The papers stage: a page is laid on the desk's sheet, its rows are written in, the figure that matters is
      // framed; then the next page is laid over it.
      const papers = gsap.utils.toArray<HTMLElement>("[data-paper]");
      const turn = 0.24;
      papers.forEach((paper, index) => {
        const at = 1.92 + index * turn;
        const rows = within(paper, "[data-arrives]");
        if (index === 0) {
          timeline.fromTo(paper, { opacity: 0 }, { opacity: 1, duration: 0.08, ease: "none" }, at);
        } else {
          timeline.fromTo(
            paper,
            { xPercent: 130, yPercent: 10, rotate: 9, opacity: 1 },
            {
              xPercent: 0,
              yPercent: 0,
              rotate: index % 2 ? 1.1 : -0.8,
              duration: 0.14,
              ease: "power3.out",
            },
            at - 0.04,
          );
        }
        timeline.fromTo(
          rows,
          { opacity: 1 },
          { opacity: 0, duration: 0.03, stagger: 0.09 / Math.max(1, rows.length), ease: "none" },
          at + 0.08,
        );
        timeline.fromTo(
          within(paper, "[data-framed]"),
          { opacity: 0, scale: 1.18 },
          { opacity: 1, scale: 1, duration: 0.05, stagger: 0.02, ease: "power2.out" },
          at + 0.17,
        );
      });

      // The design stage: the print comes off the cup's wall, lies flat beside it, then goes back on.
      timeline.fromTo(
        "[data-print]",
        { clipPath: "inset(0% 0% 0% 0%)" },
        {
          clipPath: "inset(0% 0% 0% 100%)",
          duration: 0.22,
          ease: "power1.inOut",
          immediateRender: false,
        },
        1.22,
      );
      timeline.fromTo(
        "[data-flat]",
        { opacity: 0, xPercent: -46, scaleX: 0.3, rotate: -7, clipPath: "inset(0% 100% 0% 0%)" },
        {
          opacity: 1,
          xPercent: 0,
          scaleX: 1,
          rotate: 0,
          clipPath: "inset(0% 0% 0% 0%)",
          duration: 0.3,
          ease: "power2.out",
        },
        1.24,
      );
      timeline.to(
        "[data-flat]",
        { opacity: 0, xPercent: -46, scaleX: 0.3, rotate: -7, duration: 0.2, ease: "power2.in" },
        1.74,
      );
      timeline.to(
        "[data-print]",
        { clipPath: "inset(0% 0% 0% 0%)", duration: 0.18, ease: "power1.inOut" },
        1.78,
      );

      // The print stage: first the proof - the visitor's print appears on the proof sheet, the sample that is
      // approved before the run; then the press, with a finished cup standing before it. How the ink meets the
      // cup is not shown.
      timeline.set("[data-cup-body]", { opacity: 1 }, 0);
      timeline.set("[data-cup-body]", { opacity: 0 }, 2.5);
      timeline.fromTo(
        "[data-proof]",
        { opacity: 0, clipPath: "inset(0% 100% 0% 0%)" },
        { opacity: 1, clipPath: "inset(0% 0% 0% 0%)", duration: 0.16, ease: "power1.inOut" },
        3.02,
      );
      timeline.fromTo(
        "[data-plate-then]",
        { opacity: 0 },
        { opacity: 1, duration: 0.12, ease: "power1.inOut" },
        3.36,
      );
      timeline.to("[data-cup-body]", { opacity: 1, duration: 0.1, ease: "none" }, 3.46);
      // The warehouse stage: the scanner's line crosses the label and the carton's code is there.
      timeline.fromTo(
        "[data-scan]",
        { top: "4%", opacity: 0.9 },
        { top: "96%", opacity: 0.9, duration: 0.16, ease: "none" },
        4.12,
      );
      timeline.to("[data-scan]", { opacity: 0, duration: 0.03 }, 4.28);
      timeline.fromTo(
        "[data-label-print]",
        { clipPath: "inset(0% 0% 100% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 0.16, ease: "none" },
        4.12,
      );
      // The 3D truck: the lens moves in, the lamps come on, and at the end it pulls away from the dock.
      timeline.fromTo(
        truck,
        { push: 0 },
        { push: 1, duration: 1.1, ease: "none", onUpdate: driveTruck },
        4.85,
      );
      timeline.fromTo(
        truck,
        { lights: 0 },
        { lights: 1, duration: 0.12, ease: "power1.in", onUpdate: driveTruck },
        5.3,
      );
      timeline.fromTo(
        truck,
        { away: 0 },
        { away: 1, duration: 0.3, ease: "none", onUpdate: driveTruck },
        5.68,
      );
      // The photograph that stands in for it: its lamps come on at the same moment.
      timeline.fromTo(
        "[data-lamp]",
        { opacity: 0 },
        { opacity: 1, duration: 0.12, ease: "power1.in" },
        5.3,
      );

      // The rail: the line fills with the scroll, the stage being told is lit.
      const rail = host.querySelector<HTMLElement>("[data-rail]");
      timeline.fromTo(
        "[data-rail]",
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: 0.14 },
        0.8,
      );
      timeline.fromTo(
        "[data-rail-fill]",
        { scaleX: 0 },
        { scaleX: 1, duration: 5, ease: "none" },
        1,
      );
      timeline.eventCallback("onUpdate", () => {
        // Two stages before the dock, the model is fetched.
        if (timeline.time() > TRUCK_LOAD_FROM) askForTruck();
        if (rail)
          rail.dataset.at = String(Math.min(STAGES.length, Math.floor(timeline.time() + 0.1)));
      });
      // The way out: the truck has left; the words and the rail retire and the dock sinks into the dark the next
      // section opens on, so no picture is cut off against another.
      const last = scenes[scenes.length - 1];
      if (last) {
        timeline.to(
          within(last, "[data-copy]"),
          { opacity: 0, y: -24, duration: 0.14, ease: "power1.in" },
          STAGES.length + 1.02,
        );
        timeline.to(
          within(last, "[data-plate]"),
          { opacity: 0.12, scale: 1.08, duration: 0.3, ease: "power1.inOut" },
          STAGES.length + 1,
        );
      }
      timeline.to(
        "[data-rail]",
        { opacity: 0, y: 16, duration: 0.14, ease: "power1.in" },
        STAGES.length + 1.04,
      );
      timeline.set({}, {}, STAGES.length + JOURNEY_EXIT + 1);
    }, host);
    return () => {
      gone = true;
      truckScene.current?.dispose();
      truckScene.current = null;
      context.revert();
      setLive(false);
    };
  }, []);

  return (
    <section
      ref={root}
      className={css.journey}
      data-live={live}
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
            <div data-body className="mt-8 max-w-[34rem]">
              <ShopNameField />
            </div>
            <div data-body className="mt-8 flex flex-wrap items-center gap-3">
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
          <StageScreen
            key={stage.id}
            stage={stage}
            index={index}
            ink={ink}
            name={printedName}
            methods={methods}
            flatArea={flatArea}
          />
        ))}
        {/* The blank cup lies under the printed one: the print pass uncovers the print from left to right. */}
        <div ref={cup} className={css.cup}>
          <div data-cup-body className={css.cupBody}>
            {LANDING_ASSETS.C1.ready ? (
              // eslint-disable-next-line @next/next/no-img-element -- the same file the canvas draws from
              <img src={LANDING_ASSETS.C1.src} alt="" />
            ) : null}
            <canvas
              ref={printed}
              data-print
              width={800}
              height={1000}
              role="img"
              aria-label="Chiếc ly giấy mang tên quán bạn vừa gõ"
            />
          </div>
        </div>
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
