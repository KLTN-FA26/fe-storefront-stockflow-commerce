import Image from "next/image";

import { cn } from "@/lib/cn";

import { LANDING_ASSETS, type LandingAssetId } from "./data/landing-assets";
import { MATERIALS } from "./data/material-colours";

/**
 * Stand-ins for the photographs and document captures that are still to be supplied (script, section 4): drawings in
 * the slot's own aspect ratio, so replacing one with its file moves nothing. `AssetSlot` shows the file once
 * `LANDING_ASSETS` marks it ready.
 */

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 3,
  strokeLinejoin: "round",
  strokeLinecap: "round",
} as const;

function range(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

/** A2: a cup printing and forming line, seen from the side. */
function PrintLine() {
  return (
    <svg
      viewBox="0 150 2100 700"
      preserveAspectRatio="xMidYMid slice"
      className="size-full"
      aria-hidden="true"
    >
      <g {...stroke} fill="var(--bg-surface)">
        <path d="M0 760H2100" />
        <path d="M0 230H2100" strokeWidth={2} />
        {range(7).map((lamp) => (
          <path
            key={lamp}
            d={`M${150 + lamp * 300} 230V262M${110 + lamp * 300} 262H${190 + lamp * 300}`}
            strokeWidth={2}
          />
        ))}
        <circle cx="170" cy="620" r="130" />
        <circle cx="170" cy="620" r="34" />
        <path d="M170 490H420L470 430H1010" fill="none" />
        {range(4).map((unit) => (
          <g key={unit} transform={`translate(${470 + unit * 140} 0)`}>
            <rect x="0" y="350" width="110" height="410" rx="6" />
            <circle cx="55" cy="430" r="34" />
            <circle cx="55" cy="520" r="34" />
            <path d="M20 640H90M20 680H90" />
          </g>
        ))}
        <path d="M1030 430H1110L1150 520" fill="none" />
        {range(5).map((machine) => (
          <g key={machine} transform={`translate(${1150 + machine * 180} 0)`}>
            <rect x="0" y="470" width="150" height="290" rx="6" />
            <path d="M30 470L50 380H100L120 470" />
            <circle cx="75" cy="590" r="46" />
            <path d="M75 544V636M29 590H121" />
          </g>
        ))}
        {range(3).map((stack) => (
          <path key={stack} d={`M${2010 + stack * 26} 760V600`} strokeWidth={12} />
        ))}
      </g>
    </svg>
  );
}

/** A3: pallet racking with cartons, each carrying one white label. */
function Racking() {
  return (
    <svg
      viewBox="0 0 1440 960"
      preserveAspectRatio="xMidYMid slice"
      className="size-full"
      aria-hidden="true"
    >
      <g {...stroke}>
        <path d="M0 880H1440" />
        {range(5).map((upright) => (
          <path key={upright} d={`M${120 + upright * 300} 880V90`} strokeWidth={8} />
        ))}
        {range(3).map((level) => (
          <path key={level} d={`M120 ${620 - level * 250}H1320`} strokeWidth={8} />
        ))}
        {range(3).flatMap((level) =>
          range(4).flatMap((bay) =>
            range(2).map((carton) => {
              const x = 150 + bay * 300 + carton * 124;
              const y = (level === 0 ? 880 : 870 - level * 250) - 150;
              return (
                <g key={`${level}-${bay}-${carton}`}>
                  <rect
                    x={x}
                    y={y}
                    width="112"
                    height="150"
                    fill={MATERIALS.kraftLight}
                    stroke={MATERIALS.kraftDark}
                  />
                  <rect
                    x={x + 30}
                    y={y + 50}
                    width="52"
                    height="34"
                    fill={MATERIALS.label}
                    stroke="none"
                  />
                </g>
              );
            }),
          ),
        )}
      </g>
    </svg>
  );
}

/** A4: a box truck backed up to the dock, a pallet of cartons waiting behind it. */
function Dock() {
  return (
    <svg
      viewBox="0 0 1440 960"
      preserveAspectRatio="xMidYMid slice"
      className="size-full"
      aria-hidden="true"
    >
      <g {...stroke}>
        <path d="M0 800H1440" />
        <rect x="160" y="300" width="640" height="380" rx="8" fill={MATERIALS.truckPaint} />
        <path d="M800 300L880 250M800 680L880 700M880 250V700" />
        <path d="M160 470H60Q20 470 20 520V680H160" fill={MATERIALS.truckPaint} />
        <path d="M50 500H140V580H30" />
        <circle cx="130" cy="720" r="76" fill={MATERIALS.tyre} />
        <circle cx="640" cy="720" r="76" fill={MATERIALS.tyre} />
        <circle cx="130" cy="720" r="26" />
        <circle cx="640" cy="720" r="26" />
        {range(3).flatMap((layer) =>
          range(3).map((carton) => {
            const x = 990 + carton * 126;
            const y = 760 - (layer + 1) * 132;
            return (
              <g key={`${layer}-${carton}`}>
                <rect
                  x={x}
                  y={y}
                  width="120"
                  height="126"
                  fill={MATERIALS.kraftLight}
                  stroke={MATERIALS.kraftDark}
                />
                <rect
                  x={x + 34}
                  y={y + 44}
                  width="52"
                  height="32"
                  fill={MATERIALS.label}
                  stroke="none"
                />
              </g>
            );
          }),
        )}
        <path d="M970 770H1390M990 800V770M1180 800V770M1370 800V770" strokeWidth={8} />
      </g>
    </svg>
  );
}

const DRAWINGS = { A2: PrintLine, A3: Racking, A4: Dock } as const;

/** A photograph slot: the supplied file, or its drawn stand-in. The parent gives it its size. */
export function AssetSlot({
  id,
  alt,
  className,
}: {
  id: keyof typeof DRAWINGS;
  alt: string;
  className?: string;
}) {
  const asset = LANDING_ASSETS[id];
  const Drawing = DRAWINGS[id];
  return asset.ready ? (
    <Image
      src={asset.src}
      alt={alt}
      width={asset.width}
      height={asset.height}
      sizes="100vw"
      className={cn("size-full object-cover", className)}
    />
  ) : (
    <div
      role="img"
      aria-label={alt}
      className={cn("bg-bg-muted text-ink-tertiary size-full", className)}
    >
      <Drawing />
    </div>
  );
}

// ---- the six products of the shelf (A1-1 to A1-6), drawn in millimetres ----

/**
 * Screen pixels per millimetre. A 300 mm bag beside a 110 mm cup at one scale leaves the cups as specks, so the bags
 * are drawn smaller than the cups' scale: a bag still stands taller than a cup, as the script asks.
 */
const CUP_SCALE = 1.7;
const BAG_SCALE = 0.86;

function CupShape({
  topWidth,
  bottomWidth,
  height,
  fill,
  clear = false,
}: {
  topWidth: number;
  bottomWidth: number;
  height: number;
  fill: string;
  clear?: boolean;
}) {
  const width = topWidth + 8;
  const inset = (topWidth - bottomWidth) / 2;
  return (
    <svg
      viewBox={`0 0 ${width} ${height + 6}`}
      width={width * CUP_SCALE}
      height={(height + 6) * CUP_SCALE}
      aria-hidden="true"
    >
      <path
        d={`M4 5H${4 + topWidth}L${4 + topWidth - inset} ${height + 3}H${4 + inset}Z`}
        fill={fill}
        fillOpacity={clear ? 0.45 : 1}
        stroke="currentColor"
        strokeWidth={0.8}
        strokeLinejoin="round"
      />
      <rect
        x="1"
        y="2"
        width={topWidth + 6}
        height="5"
        rx="2.5"
        fill={fill}
        stroke="currentColor"
        strokeWidth={0.8}
      />
      {clear ? (
        <path
          d={`M${topWidth * 0.3} 14L${topWidth * 0.36} ${height - 8}`}
          stroke="white"
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.8}
        />
      ) : null}
    </svg>
  );
}

function BagShape({ fill, fold }: { fill: string; fold: string }) {
  return (
    <svg viewBox="0 0 208 352" width={208 * BAG_SCALE} height={352 * BAG_SCALE} aria-hidden="true">
      <path
        d="M66 54C66 6 142 6 142 54"
        fill="none"
        stroke={fold}
        strokeWidth={5}
        strokeLinecap="round"
      />
      <path
        d="M4 50H204V348H4Z"
        fill={fill}
        stroke="currentColor"
        strokeWidth={1.2}
        strokeLinejoin="round"
      />
      <path d="M4 50L34 100V348M34 100H204" fill="none" stroke={fold} strokeWidth={1.5} />
    </svg>
  );
}

const SHELF_DRAWINGS: Record<string, () => React.JSX.Element> = {
  "A1-1": () => <CupShape topWidth={90} bottomWidth={60} height={110} fill={MATERIALS.paper} />,
  "A1-2": () => <CupShape topWidth={90} bottomWidth={60} height={110} fill={MATERIALS.kraft} />,
  "A1-3": () => (
    <CupShape topWidth={98} bottomWidth={62} height={122} fill={MATERIALS.petTint} clear />
  ),
  "A1-4": () => <CupShape topWidth={95} bottomWidth={60} height={120} fill={MATERIALS.ppTint} />,
  "A1-5": () => <BagShape fill={MATERIALS.kraft} fold={MATERIALS.kraftDark} />,
  "A1-6": () => <BagShape fill={MATERIALS.paper} fold={MATERIALS.documentRule} />,
};

/** One product standing on the shelf: its cut-out photograph, or the drawn shape at the same scale. */
export function ShelfItem({ id, alt }: { id: LandingAssetId; alt: string }) {
  const asset = LANDING_ASSETS[id];
  const Drawing = SHELF_DRAWINGS[id];
  if (asset.ready) {
    return (
      <Image
        src={asset.src}
        alt={alt}
        width={asset.width}
        height={asset.height}
        sizes="16vw"
        className="h-auto w-full object-contain"
      />
    );
  }
  return Drawing ? (
    <span role="img" aria-label={alt} className="text-ink-tertiary block">
      <Drawing />
    </span>
  ) : null;
}

// ---- the four documents of the desk (D1 to D4) ----

export type SheetKind = "D1" | "D2" | "D3" | "D4";
const SHEET_TITLES: Record<SheetKind, string> = {
  D1: "BÁO GIÁ",
  D2: "HỢP ĐỒNG",
  D3: "PHIẾU GIAO HÀNG",
  D4: "HOÁ ĐƠN ĐIỆN TỬ",
};

/** An A4 sheet: the capture of the system's PDF, or ruled lines under the document's name until it is supplied. */
export function Sheet({ kind }: { kind: SheetKind }) {
  const asset = LANDING_ASSETS[kind];
  if (asset.ready) {
    return (
      <Image
        src={asset.src}
        alt=""
        width={asset.width}
        height={asset.height}
        sizes="25vw"
        className="size-full object-cover"
      />
    );
  }
  const contract = kind === "D2";
  return (
    <svg viewBox="0 0 210 297" className="size-full" aria-hidden="true">
      <rect width="210" height="297" fill="white" />
      <rect x="20" y="18" width="34" height="6" fill={MATERIALS.documentInk} />
      <rect x="20" y="28" width="60" height="2.4" fill={MATERIALS.documentRule} />
      <rect x="140" y="18" width="50" height="2.4" fill={MATERIALS.documentRule} />
      <rect x="152" y="24" width="38" height="2.4" fill={MATERIALS.documentRule} />
      <text
        x="105"
        y="58"
        textAnchor="middle"
        fontSize="12"
        fontWeight="700"
        fill={MATERIALS.documentInk}
      >
        {SHEET_TITLES[kind]}
      </text>
      {contract ? (
        <>
          {range(4).map((clause) => (
            <g key={clause} transform={`translate(0 ${76 + clause * 38})`}>
              <rect x="20" y="0" width="38" height="3" fill={MATERIALS.documentInk} />
              {range(3).map((line) => (
                <rect
                  key={line}
                  x="20"
                  y={8 + line * 7}
                  width={line === 2 ? 110 : 170}
                  height="2.4"
                  fill={MATERIALS.documentRule}
                />
              ))}
            </g>
          ))}
          <rect x="20" y="236" width="38" height="38" fill={MATERIALS.documentFill} />
          <rect x="24" y="240" width="9" height="9" fill={MATERIALS.documentInk} />
          <rect x="45" y="240" width="9" height="9" fill={MATERIALS.documentInk} />
          <rect x="24" y="261" width="9" height="9" fill={MATERIALS.documentInk} />
          <rect x="88" y="270" width="42" height="2.4" fill={MATERIALS.documentRule} />
          <rect x="146" y="270" width="42" height="2.4" fill={MATERIALS.documentRule} />
        </>
      ) : (
        <>
          {range(3).map((line) => (
            <rect
              key={line}
              x="20"
              y={76 + line * 7}
              width={line === 2 ? 70 : 96}
              height="2.4"
              fill={MATERIALS.documentRule}
            />
          ))}
          <rect x="20" y="108" width="170" height="12" fill={MATERIALS.documentFill} />
          {range(kind === "D3" ? 6 : 5).map((row) => (
            <g key={row} transform={`translate(0 ${120 + row * 16})`}>
              <rect x="24" y="6" width="64" height="2.8" fill={MATERIALS.documentRule} />
              <rect x="108" y="6" width="18" height="2.8" fill={MATERIALS.documentRule} />
              <rect x="138" y="6" width="18" height="2.8" fill={MATERIALS.documentRule} />
              <rect x="166" y="6" width="20" height="2.8" fill={MATERIALS.documentRule} />
              <rect x="20" y="15.5" width="170" height="0.8" fill={MATERIALS.documentRule} />
            </g>
          ))}
          <rect x="126" y="232" width="64" height="2.4" fill={MATERIALS.documentRule} />
          <rect x="126" y="240" width="64" height="3.6" fill={MATERIALS.documentInk} />
          {kind === "D4" ? (
            <rect x="20" y="246" width="30" height="30" fill={MATERIALS.documentFill} />
          ) : null}
        </>
      )}
    </svg>
  );
}
