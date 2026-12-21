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
import { Sheet, type SheetKind } from "../standins";

import { drawCupComposite } from "./cup-composite";
import css from "./journey.module.css";
import { ARTWORK_ASPECT, drawCupArtwork } from "../cup-demo-artwork";
import { BACKDROP_SIZE, paintBackdrop } from "./places";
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
const PAINTED: Partial<Record<LandingAssetId, number>> = { P0: 0, P1: 0, P2: 1, P3: 2 };
const SHEETS: readonly SheetKind[] = ["D1", "D2", "D3", "D4"];
const button =
  "inline-flex h-12 items-center justify-center rounded-[var(--r-md)] px-6 text-base font-semibold transition-colors";

/**
 * The picture behind a screen and whatever stands in it. The box keeps the photograph's 16:9 shape and covers the
 * screen, so a thing placed in shares of the box stays on the same spot of the photograph at any window size, and
 * moves with it when the timeline pushes in. Without the photograph a painted place is shown, or nothing.
 */
function Plate({
  id,
  ink,
  children,
}: {
  id: LandingAssetId;
  ink: string;
  children?: React.ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const asset = LANDING_ASSETS[id];
  const painted = asset.ready ? undefined : PAINTED[id];
  useEffect(() => {
    if (painted !== undefined && canvas.current && ink) paintBackdrop(canvas.current, painted, ink);
  }, [painted, ink]);
  return (
    <div className={css.plateFrame}>
      <div data-plate className={css.plateBox}>
        {asset.ready ? (
          <Image
            src={asset.src}
            alt=""
            width={asset.width}
            height={asset.height}
            sizes="100vw"
            className={css.plate}
          />
        ) : painted !== undefined ? (
          <canvas
            ref={canvas}
            aria-hidden
            width={BACKDROP_SIZE.width}
            height={BACKDROP_SIZE.height}
            className={css.plate}
          />
        ) : null}
        {asset.ready ? children : null}
      </div>
    </div>
  );
}

/** The design on the designer's monitor: the flat print band, as the design tool shows it. */
function MonitorScreen({ ink, name }: { ink: string; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const zone = PRINT_ZONES.monitor;
  useEffect(() => {
    if (canvas.current && ink) drawCupArtwork(canvas.current, ink, name);
  }, [ink, name]);
  return (
    <div
      className={css.monitor}
      style={{
        left: share(zone.left),
        top: share(zone.top),
        width: share(zone.width),
        height: share(zone.height),
      }}
    >
      <canvas ref={canvas} aria-hidden width={980} height={Math.round(980 / ARTWORK_ASPECT)} />
    </div>
  );
}

/** A cut-out laid over the plate, when its file is supplied. */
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

/** The pallet and one carton of the warehouse stage; the label on the carton carries the visitor's shop name. */
function Cartons({ name }: { name: string }) {
  const zone = PRINT_ZONES.carton;
  const [shown, setShown] = useState(false);
  if (!LANDING_ASSETS.C3.ready || !LANDING_ASSETS.C4.ready) return null;
  return (
    <>
      <div data-pallet className={css.pallet}>
        <CutOut id="C4" kind="cut" className={css.fill} />
      </div>
      <div data-carton className={css.carton}>
        <CutOut id="C3" kind="cut" className={css.fill} onLoad={() => setShown(true)} />
        <div
          hidden={!shown}
          className={css.label}
          style={{
            left: share(zone.left),
            top: share(zone.top),
            width: share(zone.width),
            height: share(zone.height),
            transform: `skewY(${zone.skew}deg)`,
          }}
        >
          <small>LPN</small>
          <span className={css.barcode} />
          <strong>{name}</strong>
        </div>
      </div>
    </>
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

/**
 * The print run on the bench: blank cups waiting at the left of the press, printed ones lined up at its right.
 * The same photograph of the cup throughout - the printed ones are the picture the journey composed.
 */
function PrintRun({ printed }: { printed: string | null }) {
  const blank = LANDING_ASSETS.C1;
  if (!blank.ready) return null;
  return (
    <>
      {[0, 1].map((index) => (
        // eslint-disable-next-line @next/next/no-img-element -- small repeats of a file already loaded
        <img
          key={`b${index}`}
          data-blank
          data-slot={index}
          src={blank.src}
          alt=""
          className={css.runCup}
        />
      ))}
      {printed
        ? [0, 1].map((index) => (
            // eslint-disable-next-line @next/next/no-img-element -- a data URL from the journey's own canvas
            <img
              key={`p${index}`}
              data-done
              data-slot={index}
              src={printed}
              alt=""
              className={css.runCup}
            />
          ))
        : null}
    </>
  );
}

function StageScreen({
  stage,
  index,
  ink,
  name,
  printedCup,
  methods,
}: {
  stage: Stage;
  index: number;
  ink: string;
  name: string;
  /** The cup with the visitor's print, as a picture; the print stage lines printed cups up with it. */
  printedCup: string | null;
  /** The print methods' names from the print configuration, when it answered. */
  methods: readonly string[];
}) {
  return (
    <article data-scene={stage.id} data-words={stage.words} className={css.scene}>
      <Plate id={stage.plate} ink={ink}>
        {stage.id === "design" ? <MonitorScreen ink={ink} name={name} /> : null}
        {stage.id === "sample" ? <PrintRun printed={printedCup} /> : null}
        {stage.id === "cartons" ? <Cartons name={name} /> : null}
        {stage.id === "truck" ? (
          <>
            {/*
              Where a client-only 3D truck is mounted later: over the dock, under the foreground and the words.
              While this slot is empty - no WebGL, reduced motion, or the layer not ported yet - the photograph
              below stands in; once anything is mounted in it, the stylesheet hides the photograph.
            */}
            <div data-truck-slot className={css.truckSlot} />
            <Truck ink={ink} />
          </>
        ) : null}
      </Plate>
      {stage.id === "papers" ? (
        <div className={css.docs}>
          {SHEETS.map((kind) => (
            <div key={kind} data-doc className={css.doc}>
              <Sheet kind={kind} />
            </div>
          ))}
        </div>
      ) : null}
      {stage.foreground ? (
        <CutOut
          id={stage.foreground}
          kind="fg"
          className={cn(css.foreground, css[`fg${stage.foreground}`])}
        />
      ) : null}
      <div className={css.shade} />
      <svg className={css.leaders} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {stage.callouts.map((callout) => (
          <line
            key={callout.text}
            data-leader
            pathLength={1}
            x1={callout.at[0] * 100}
            y1={callout.at[1] * 100}
            x2={callout.note[0] * 100}
            y2={callout.note[1] * 100}
          />
        ))}
      </svg>
      {stage.callouts.map((callout) => (
        <p
          key={callout.text}
          data-note
          className={css.note}
          style={{ left: share(callout.note[0]), top: share(callout.note[1]) }}
        >
          {callout.text}
        </p>
      ))}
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
export function ImageJourney({ methods = [] }: { methods?: readonly string[] }) {
  const { name, ink, printedName, cupShot, setCupShot } = useShopName();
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

  useEffect(() => {
    const host = root.current;
    if (!host || window.matchMedia(REDUCED_MOTION).matches) return;
    gsap.registerPlugin(ScrollTrigger);
    setLive(true);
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
        // Notes pinned to the picture: the line is drawn from the thing to its name.
        timeline.fromTo(
          within(scene, "[data-leader]"),
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: 0.14, stagger: 0.08 },
          at + 0.28,
        );
        timeline.fromTo(
          within(scene, "[data-note]"),
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.1, stagger: 0.08 },
          at + 0.38,
        );
        if (index < scenes.length - 1) {
          timeline.to(
            within(scene, "[data-copy], [data-note], [data-leader]"),
            { opacity: 0, duration: 0.1, ease: "power1.in" },
            at + 0.74,
          );
        }
      });

      // What only one screen has.
      timeline.fromTo(
        "[data-doc]",
        { yPercent: 130, rotate: (i: number) => (i % 2 ? 14 : -14), opacity: 0 },
        { yPercent: 0, rotate: 0, opacity: 1, duration: 0.3, stagger: 0.07, ease: "power3.out" },
        1.86,
      );
      // The print stage: the cup arrives blank, the pass crosses it and leaves the print behind, the printed cups
      // of the run come up at the right. Everywhere else the cup shows its print.
      timeline.set("[data-print]", { clipPath: "inset(0% 0% 0% 0%)" }, 0);
      timeline.set("[data-print]", { clipPath: "inset(0% 100% 0% 0%)" }, 2.5);
      timeline.fromTo(
        "[data-blank]",
        { opacity: 0, xPercent: -60 },
        { opacity: 1, xPercent: 0, duration: 0.2, stagger: 0.04, ease: "power2.out" },
        2.9,
      );
      timeline.fromTo(
        "[data-print]",
        { clipPath: "inset(0% 100% 0% 0%)" },
        { clipPath: "inset(0% 0% 0% 0%)", duration: 0.34, ease: "none", immediateRender: false },
        3.08,
      );
      timeline.fromTo(
        "[data-pass]",
        { left: "12%", opacity: 1 },
        { left: "88%", opacity: 1, duration: 0.34, ease: "none", immediateRender: false },
        3.08,
      );
      timeline.to("[data-pass]", { opacity: 0, duration: 0.04 }, 3.42);
      timeline.fromTo(
        "[data-sweep]",
        { xPercent: -120, opacity: 0.9 },
        { xPercent: 420, opacity: 0.9, duration: 0.5, ease: "none" },
        3.05,
      );
      timeline.fromTo(
        "[data-done]",
        { opacity: 0, xPercent: -40 },
        { opacity: 1, xPercent: 0, duration: 0.2, stagger: 0.08, ease: "power2.out" },
        3.44,
      );
      timeline.fromTo(
        "[data-pallet]",
        { opacity: 0, xPercent: 6 },
        { opacity: 1, xPercent: 0, duration: 0.24, ease: "power2.out" },
        3.9,
      );
      timeline.fromTo(
        "[data-carton]",
        { opacity: 0, yPercent: -14 },
        { opacity: 1, yPercent: 0, duration: 0.2, ease: "power3.in" },
        4.08,
      );
      // The truck stands at the dock; its lamps come on, and the lens keeps pushing in with the plate.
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
        if (rail)
          rail.dataset.at = String(Math.min(STAGES.length, Math.floor(timeline.time() + 0.1)));
      });
      timeline.set({}, {}, STAGES.length + 1);
    }, host);
    return () => {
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
          <Plate id="P0" ink={ink} />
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
            printedCup={cupShot}
            methods={methods}
          />
        ))}
        {/* The blank cup lies under the printed one: the print pass uncovers the print from left to right. */}
        <div ref={cup} className={css.cup}>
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
          <span data-pass className={css.pass} style={{ background: ink || undefined }} />
        </div>
        <div data-sweep className={css.sweep} />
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
