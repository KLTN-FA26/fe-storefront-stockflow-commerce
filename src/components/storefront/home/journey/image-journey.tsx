"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";

import { BRAND } from "@/constants/brand";
import { cn } from "@/lib/cn";

import { LANDING_ASSETS, PRINT_ZONES, type LandingAssetId } from "../data/landing-assets";
import { LANDING_FACTS, LANDING_LINKS } from "../data/landing-facts";
import { QuoteLink, ShopNameField } from "../hero-controls";
import { useShopName } from "../shop-name";
import { createBandStage, type BandStage } from "./band-stage";
import { drawCupComposite } from "./cup-composite";
import { directJourney, type Direction } from "./direct";
import type { FlatArea } from "./flat-template";
import css from "./journey.module.css";
import { Papers } from "./papers";
import { PlatePrint, PRINTS, type PrintedPlate } from "./plate-print";
import { JOURNEY_SPAN, PLACES, type Place } from "./reel";
import { CUP_MARKS, STAGES, type Stage } from "./stages";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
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
  live,
}: {
  stage: Stage;
  index: number;
  ink: string;
  name: string;
  /** The print methods' names from the print configuration, when it answered. */
  methods: readonly string[];
  live: boolean;
}) {
  return (
    <article
      data-scene={stage.id}
      data-words={stage.words}
      // Its picture is in the film; only its words stand over it.
      data-filmed={stage.id === "sample" || stage.id === "cartons" || undefined}
      className={css.scene}
    >
      <Plate
        id={stage.plate}
        lens={stage.id === "papers"}
        under={
          // In the film the print is in the picture itself.
          !live && isPrinted(stage.plate) ? (
            <PlatePrint id={stage.plate} ink={ink} name={name} />
          ) : null
        }
      >
        {stage.id === "papers" ? <Papers /> : null}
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

const isPrinted = (id: LandingAssetId): id is PrintedPlate => id in PRINTS;

/** A place the camera passes on its way: what is seen there, in a few words. */
function Note({
  place,
  live,
  ink,
  name,
}: {
  place: Place & { shot: LandingAssetId; note: NonNullable<Place["note"]> };
  live: boolean;
  ink: string;
  name: string;
}) {
  const asset = LANDING_ASSETS[place.shot];
  return (
    <figure
      data-note={place.id}
      data-stands={place.note.stands}
      data-lines={place.note.title.length}
      className={css.note}
    >
      {live ? null : (
        <div className={css.notePicture}>
          <Image src={asset.src} alt="" width={asset.width} height={asset.height} sizes="33vw" />
          {isPrinted(place.shot) ? <PlatePrint id={place.shot} ink={ink} name={name} /> : null}
        </div>
      )}
      <div data-shade className={css.noteShade} />
      <figcaption data-copy className={css.noteWords}>
        <h3 className={css.noteTitle}>
          {place.note.title.map((line) => (
            <span key={line} className={css.mask}>
              <span data-line>{line}</span>
            </span>
          ))}
        </h3>
        <p data-body className={css.noteText}>
          {place.note.text}
        </p>
      </figcaption>
    </figure>
  );
}

/** The places passed on the way to a stage, in the film's order. */
const notesBefore = (id: "cartons" | "truck") => {
  const end = PLACES.findIndex((place) => place.id === (id === "truck" ? "dock" : id));
  const start = id === "truck" ? PLACES.findIndex((place) => place.id === "cartons") : 0;
  return PLACES.slice(start, end).filter(
    (place): place is Place & { shot: LandingAssetId; note: NonNullable<Place["note"]> } =>
      Boolean(place.note && place.shot),
  );
};

/**
 * Sections 1 and 2 of the home page: the opening screen and the five stages of an order, told with photographs.
 * As served, for a visitor who asked for less motion and without WebGL, the screens are stacked and complete.
 * Otherwise they are laid over one another in a sticky stage and one camera goes from the counter to the dock
 * (reel.ts says where it stands and how it gets there, direct.ts what happens at each place).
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
  /** The band as a sheet of paper over the cup's photograph, once the journey runs. */
  const sheet = useRef<HTMLCanvasElement>(null);
  const dims = useRef<SVGSVGElement>(null);
  const whip = useRef<SVGFEGaussianBlurElement>(null);
  const band = useRef<BandStage | null>(null);
  const direction = useRef<Direction | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [live, setLive] = useState(false);
  const look = useRef({ photo, ink, name, printedName });
  const paint = useRef<() => void>(() => undefined);
  /** The copy of the cup the closing section shows. */
  const shot = useRef({ url: "", gone: false });
  useEffect(() => {
    const held = shot.current;
    held.gone = false;
    return () => {
      held.gone = true;
      URL.revokeObjectURL(held.url);
      held.url = "";
      setCupShot(null);
    };
  }, [setCupShot]);

  useEffect(() => {
    if (!LANDING_ASSETS.C1.ready) return;
    const image = new window.Image();
    image.onload = () => setPhoto(image);
    image.src = LANDING_ASSETS.C1.src;
  }, []);

  // The cup is redrawn when the name or the colour changes; the closing section gets a copy once typing rests.
  useEffect(() => {
    look.current = { photo, ink, name, printedName };
    paint.current = () => {
      const now = look.current;
      // Until the photograph is here nothing is drawn: no stand-in cup flashes up before it.
      if (!now.photo && LANDING_ASSETS.C1.ready) return;
      const onSheet = Boolean(now.photo && now.ink && band.current?.mount(now.photo));
      // The sheet carries the print; the picture under it is then the bare cup.
      if (onSheet) band.current?.setLook(now.ink, now.name);
      if (printed.current)
        drawCupComposite(printed.current, {
          photo: now.photo,
          ink: onSheet ? "" : now.ink,
          text: onSheet ? "" : now.name,
        });
    };
    paint.current();
    if (!ink) return;
    direction.current?.print(ink, printedName);
    const timer = window.setTimeout(() => {
      // The copy always shows the whole print, wherever the scroll has the band.
      const whole = document.createElement("canvas");
      whole.width = 800;
      whole.height = 1000;
      drawCupComposite(whole, { photo, ink, text: name });
      // Encoded away from the page's own thread.
      whole.toBlob(
        (blob) => {
          if (!blob || shot.current.gone) return;
          URL.revokeObjectURL(shot.current.url);
          setCupShot((shot.current.url = URL.createObjectURL(blob)));
        },
        "image/webp",
        0.9,
      );
    }, 400);
    return () => window.clearTimeout(timer);
  }, [photo, ink, name, printedName, setCupShot]);

  useEffect(() => {
    direction.current?.setInk(ink);
  }, [ink]);

  useEffect(() => {
    const host = root.current;
    if (!host || !cup.current || !sheet.current || !whip.current) return;
    const stacked = () => {
      host.dataset.live = "false";
      delete host.dataset.opening;
    };
    if (window.matchMedia(REDUCED_MOTION).matches) return stacked();
    const stage = host.firstElementChild as HTMLElement;
    const made = createBandStage({
      stage,
      cup: cup.current,
      canvas: sheet.current,
      dims: dims.current,
      flatArea,
      start: CUP_MARKS[0],
    });
    const directed = directJourney(host, {
      band: made,
      whip: whip.current,
      ink: () => look.current.ink,
    });
    if (!directed) {
      made.dispose();
      return stacked();
    }
    band.current = made;
    direction.current = directed;
    setLive(true);
    // The photograph may have arrived before the journey was set up.
    paint.current();
    if (look.current.ink) directed.print(look.current.ink, look.current.printedName);
    return () => {
      directed.dispose();
      made.dispose();
      band.current = null;
      direction.current = null;
      setLive(false);
      paint.current();
    };
  }, [flatArea]);

  return (
    <section
      ref={root}
      className={css.journey}
      data-journey=""
      data-live={live}
      data-span={JOURNEY_SPAN}
      // The page's opening script (opening.ts) may have set it running already.
      suppressHydrationWarning
      aria-label="Từ tệp thiết kế đến chuyến xe"
    >
      <div className={css.stage}>
        <div data-scene="hero" className={cn(css.scene, css.hero)}>
          <Plate id="P0">
            <canvas data-optics aria-hidden className={css.optics} />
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
            {stage.id === "sample" ? (
              // The film: every place from the light table to the dock, drawn by one projector (film.ts).
              <div data-film aria-hidden className={css.film}>
                <div data-film-frame className={css.filmFrame}>
                  <canvas data-film-canvas className={css.filmCanvas} />
                </div>
              </div>
            ) : null}
            {stage.id === "cartons" || stage.id === "truck" ? (
              <div className={css.notes}>
                {notesBefore(stage.id).map((place) => (
                  <Note key={place.id} place={place} live={live} ink={ink} name={printedName} />
                ))}
              </div>
            ) : null}
            <StageScreen
              stage={stage}
              index={index}
              ink={ink}
              name={printedName}
              methods={methods}
              live={live}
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
          </div>
        </div>
        <canvas ref={sheet} data-sheet aria-hidden className={css.sheet} />
        <svg ref={dims} data-dims aria-hidden className={css.dims}>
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
        <div data-veil aria-hidden className={css.veil} />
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
