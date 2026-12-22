"use client";

import Image from "next/image";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { QuoteLink } from "@/components/storefront/quote-link";
import { BRAND } from "@/constants/brand";
import { SITE_PAGES } from "@/constants/site-pages";
import { cn } from "@/lib/cn";

import { LANDING_ASSETS, PRINT_ZONES, type LandingAssetId } from "../data/landing-assets";
import { InkCard, NameHeadline } from "../hero-controls";
import heroCss from "../hero.module.css";
import { useShopName } from "../shop-name";
import { serif } from "../type";
import { createBandStage, type BandStage } from "./band-stage";
import { drawCupComposite } from "./cup-composite";
import { directJourney, type Direction } from "./direct";
import css from "./journey.module.css";
import type { FlatArea } from "./layout";
import { NamedCup } from "./named-cup";
import { Papers } from "./papers";
import { PlatePrint } from "./plate-print";
import { JOURNEY_SPAN } from "./reel";
import { STAGES, type Stage } from "./stages";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const PRODUCTS = SITE_PAGES.products.href;
const share = (value: number) => `${value * 100}%`;

const millimetres = (value: number) => value.toLocaleString("vi-VN", { maximumFractionDigits: 2 });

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
      <Image
        src={LANDING_ASSETS.T1.src}
        alt=""
        width={LANDING_ASSETS.T1.width}
        height={LANDING_ASSETS.T1.height}
        sizes="60vw"
        className={css.fill}
        loading="eager"
        // The mark is laid on it only once it is there.
        onLoad={() => setShown(true)}
      />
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

/** Where the camera goes for each name on the rail. */
const RAIL_PLACES = ["design", "quote", "print", "warehouse", "dock"] as const;

function StageScreen({
  stage,
  index,
  ink,
  name,
  live,
}: {
  stage: Stage;
  index: number;
  ink: string;
  name: string;
  live: boolean;
}) {
  return (
    <article data-scene={stage.id} className={css.scene}>
      <Plate
        id={stage.plate}
        lens={stage.id === "papers"}
        // In the film the print is in the picture itself.
        under={!live && stage.id === "print" ? <PlatePrint ink={ink} name={name} /> : null}
      >
        {stage.id === "papers" ? <Papers name={name} /> : null}
        {stage.id === "truck" ? (
          <div data-truck-layer>
            {/*
              Where the 3D truck is mounted: over the dock, under the foreground and the words. While this slot
              is empty - no WebGL, reduced motion, the model not arrived - the photograph below stands in; once
              the canvas is in it, the stylesheet hides the photograph.
            */}
            <div data-truck-slot className={css.truckSlot} />
            <Truck ink={ink} />
          </div>
        ) : null}
      </Plate>
      {/* Without the film the opening screen's cup stays up there; the desk gets one of its own. */}
      {!live && stage.id === "design" ? (
        <div className={css.deskCup}>
          <NamedCup />
        </div>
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
        </div>
        <div className={css.facts}>
          <p data-figure className={css.figure}>
            <strong
              data-count={typeof stage.figure.value === "number" ? stage.figure.value : undefined}
            >
              {stage.figure.value}
            </strong>
            {stage.figure.unit ? <span>{stage.figure.unit}</span> : null}
            <small>{stage.figure.label}</small>
          </p>
          <p data-body className={css.body}>
            {stage.body}
          </p>
        </div>
      </div>
    </article>
  );
}

/**
 * Sections 1 and 2 of the home page: the opening screen and the five stages of an order, told with photographs.
 * As served, for a visitor who asked for less motion and without WebGL, the screens are stacked and complete.
 * Otherwise they are laid over one another in a sticky stage and one camera goes from the counter to the dock
 * (reel.ts says where it stands and how it gets there, direct.ts what happens at each place).
 */
export function ImageJourney({
  flatArea = null,
  children,
}: {
  /** The 12 oz cup's flat print area as the print configuration stores it; no figure is shown without it. */
  flatArea?: FlatArea | null;
  /** The products, on the ground the journey ends at. */
  children: ReactNode;
}) {
  const { ink, printedName: name } = useShopName();
  const root = useRef<HTMLElement>(null);
  const cup = useRef<HTMLDivElement>(null);
  const printed = useRef<HTMLCanvasElement>(null);
  /** The band as a sheet of paper over the cup's photograph, once the journey runs. */
  const sheet = useRef<HTMLCanvasElement>(null);
  const dims = useRef<SVGSVGElement>(null);
  const band = useRef<BandStage | null>(null);
  const direction = useRef<Direction | null>(null);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [live, setLive] = useState(false);
  const look = useRef({ photo, ink, name });
  const paint = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!LANDING_ASSETS.C1.ready) return;
    const image = new window.Image();
    image.onload = () => setPhoto(image);
    image.src = LANDING_ASSETS.C1.src;
  }, []);

  // The cup is redrawn when the name or the colour changes.
  useEffect(() => {
    look.current = { photo, ink, name };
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
    direction.current?.print(ink, name);
  }, [photo, ink, name]);

  useEffect(() => {
    direction.current?.setInk(ink);
  }, [ink]);

  useEffect(() => {
    const host = root.current;
    if (!host || !cup.current || !sheet.current) return;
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
    });
    const directed = directJourney(host, {
      band: made,
      ink: () => look.current.ink,
      failed: () => {
        end();
        stacked();
      },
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
    if (look.current.ink) directed.print(look.current.ink, look.current.name);
    let ended = false;
    function end() {
      if (ended || !directed) return;
      ended = true;
      directed.dispose();
      made.dispose();
      band.current = null;
      direction.current = null;
      setLive(false);
      paint.current();
    }
    return end;
  }, [flatArea]);

  return (
    <section
      ref={root}
      className={cn(css.journey, serif.variable)}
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
          <div className={heroCss.words}>
            <h1 data-body>
              <span className={heroCss.lead}>Ly in tên</span>
              <NameHeadline />
            </h1>
            <InkCard />
            <p data-body className={heroCss.lede}>
              <Link href={`${PRODUCTS}#cup-paper-white`}>Ly giấy</Link>,{" "}
              <Link href={`${PRODUCTS}#cup-pet`}>ly nhựa</Link> và{" "}
              <Link href={`${PRODUCTS}#bag-kraft-brown`}>túi kraft</Link> in theo thiết kế của bạn,
              bán theo thùng cho doanh nghiệp.
            </p>
            <div data-body className={heroCss.actions}>
              <QuoteLink className={heroCss.primary ?? ""} />
              <Link href="#gia-thi-truong" className={heroCss.quiet}>
                Giá tham khảo
              </Link>
            </div>
          </div>
          <ul data-body className={heroCss.facts}>
            <li>Mỗi đơn có hợp đồng và hoá đơn VAT</li>
            <li>Hình để tham khảo, màu in thật có thể khác màn hình</li>
          </ul>
        </div>
        {/* The film: the blanks, the warehouse and the dock, drawn by one projector (film.ts). */}
        <div data-film aria-hidden className={css.film}>
          <canvas data-film-canvas className={css.filmCanvas} />
        </div>
        {/* What the camera passes close by, out of focus: the press's frame, the end of a rack. */}
        <div data-pillar="press" aria-hidden className={css.pillar} />
        <div data-pillar="rack" aria-hidden className={css.pillar} />
        {STAGES.map((stage, index) => (
          <StageScreen
            key={stage.id}
            stage={stage}
            index={index}
            ink={ink}
            name={name}
            live={live}
          />
        ))}
        <div data-scene="shelf" className={css.scene}>
          <Plate id="P10" />
          <div data-shade className={css.shade} />
          {children}
        </div>
        {/* The cup of the opening screen and the design stage; there its template comes off and stands beside it. */}
        <div data-cup-layer className={css.cupLayer}>
          <div ref={cup} className={css.cup}>
            <span className={css.cupShadow} />
            <div className={css.cupBody}>
              <canvas
                ref={printed}
                width={1200}
                height={1500}
                role="img"
                aria-label="Chiếc ly giấy in tên quán bạn"
              />
            </div>
          </div>
        </div>
        <canvas ref={sheet} data-sheet aria-hidden className={css.sheet} />
        <svg ref={dims} data-dims aria-hidden className={css.dims}>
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
              <button type="button" data-go={RAIL_PLACES[index]}>
                {stage.rail}
              </button>
            </li>
          ))}
          <li className={css.skip}>
            <button type="button" data-go="shelf">
              Xem sản phẩm
            </button>
          </li>
        </ol>
      </div>
    </section>
  );
}
