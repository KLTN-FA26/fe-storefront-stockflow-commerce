import { useId } from "react";

import { BRAND } from "@/constants/brand";
import { cn } from "@/lib/cn";

import type { ProductCode } from "@/content/pages/products";

/** The name printed on every picture of these pages: the company's own. */
export const SAMPLE_NAME = `${BRAND.wordmark.primary}${BRAND.wordmark.accent}`;

/** Where the print lies on each photograph, in a 400 x 500 frame, measured on `public/landing/A1-*.webp`. */
interface Surface {
  /** Baseline of the name and how far its middle bows. */
  y: number;
  bow: number;
  /** An all-round print: the wall of the cup in solid ink, the name left out of it. */
  wrap?: string;
  /** Ink lies on plastic as a film; paper takes it in, so the paper's shading shows through. */
  film?: boolean;
}

const SURFACES: Readonly<Record<ProductCode, Surface>> = {
  CUP_PAPER_WHITE: {
    y: 303,
    bow: 9,
    wrap: "M76 128 Q198 142 319 128 L281 404 Q198 418 111 404 Z",
  },
  CUP_KRAFT: { y: 292, bow: 9 },
  CUP_PET: { y: 300, bow: 8, film: true },
  CUP_PP: { y: 280, bow: 8, film: true },
  BAG_KRAFT_BROWN: { y: 330, bow: 0 },
  BAG_KRAFT_WHITE: { y: 340, bow: 0 },
};

/**
 * The print of a product, laid over its photograph. It is the one place that draws artwork: a design made elsewhere
 * replaces the body of this function and nothing else on the page changes.
 *
 * @param name what is printed
 * @param ink any CSS colour
 * @param size height of the lettering, in the 400 x 500 frame of the photograph
 */
export function ProductPrint({
  code,
  name,
  ink,
  size,
}: {
  code: ProductCode;
  name: string;
  ink: string;
  size: number;
}) {
  const { y, bow, wrap, film } = SURFACES[code];
  const line = useId();
  return (
    <svg
      viewBox="0 0 400 500"
      aria-hidden="true"
      className={cn("absolute inset-0 size-full", film ? "opacity-95" : "mix-blend-multiply")}
    >
      {wrap ? <path d={wrap} fill={ink} /> : null}
      <path id={line} d={`M40 ${y} Q198 ${y + bow * 2} 356 ${y}`} fill="none" />
      <text
        fontSize={size}
        fill={wrap ? "var(--stock-paper)" : ink}
        textAnchor="middle"
        className="[font-family:var(--font-public-serif)] font-semibold italic [font-stretch:75%]"
      >
        <textPath href={`#${line}`} startOffset="50%">
          {name}
        </textPath>
      </text>
    </svg>
  );
}
