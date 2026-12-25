import Image from "next/image";

import { TypedName } from "./printed-name";

import type { CSSProperties } from "react";

interface Shown {
  /** It is in the first window. The page shows it once more, larger: both take the one file that is enough for that. */
  first?: boolean;
}

const share = (value: number) => `${(value * 100).toFixed(2)}%`;
const box = (left: number, top: number, right: number, foot: number): CSSProperties => ({
  left: share(left),
  top: share(top),
  width: share(right - left),
  height: share(foot - top),
});

/*
 * Both are rendered with the ground's shade under them (scripts/render-process-things.mjs), their fronts parallel to the
 * picture: what is lettered on them lies on it unbent.
 */
const LABEL = box(0.4385, 0.5161, 0.809, 0.8347);
const FIELDS = ["Mã hàng", "Số lượng", "Mã thùng"] as const;

/** The carton as it goes into the warehouse, with what its label says of every carton. */
export function Carton({ first = false }: Shown) {
  return (
    <span className="relative block">
      <Image
        src="/print/process-carton.webp"
        alt=""
        width={1500}
        height={1138}
        loading={first ? "eager" : "lazy"}
        sizes="(min-width: 64rem) 28vw, 60vw"
        className="h-auto w-full"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 153 100"
        fill="var(--stock-ink)"
        className="absolute"
        style={LABEL}
      >
        <text x="9" y="14" fontSize="9">
          Tên hàng: Ly giấy in
        </text>
        <text x="9" y="31" fontWeight="600">
          <TypedName fit={{ size: 14, wide: 135 }} />
        </text>
        <path d="M9 38.5H144" stroke="var(--stock-ink)" strokeWidth="0.8" />
        {FIELDS.map((field, index) => (
          <text key={field} x="9" y={52 + index * 16} fontSize="9">
            {field}
          </text>
        ))}
        <path d={BARS} />
      </svg>
    </span>
  );
}

/** How wide the label's bars and the gaps between them are, by turns. */
const WIDTHS = "3112213112413211321122131141231123112";
const BARS = Array.from(WIDTHS, Number).reduce(
  ({ x, path }, wide, index) => ({
    x: x + wide * 1.24,
    path:
      index % 2
        ? path
        : `${path}M${x.toFixed(2)} 46h${(wide * 1.24).toFixed(2)}v42h${(-wide * 1.24).toFixed(2)}z`,
  }),
  { x: 60, path: "" },
).path;

const STRIPE = box(0.115, 0.5161, 0.685, 0.5625);

/** The company's truck, driving off to the right; the bar along its side is in the visitor's ink. */
export function Truck({ first = false }: Shown) {
  return (
    <span className="relative block">
      <Image
        src="/print/process-truck.webp"
        alt=""
        width={2000}
        height={901}
        loading={first ? "eager" : "lazy"}
        sizes="(min-width: 64rem) 43vw, 90vw"
        className="h-auto w-full"
      />
      <span aria-hidden="true" className="absolute bg-[var(--tried-ink)]" style={STRIPE} />
    </span>
  );
}
