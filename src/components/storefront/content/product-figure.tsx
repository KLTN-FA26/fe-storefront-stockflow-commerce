import Image from "next/image";

import { cn } from "@/lib/cn";

import { ProductPrint, SAMPLE_NAME } from "./product-print";

import type { ProductCode } from "@/content/pages/products";
import type { CSSProperties } from "react";

interface Shot {
  src: string;
  /** The product's own edges on its photograph (4:5), in shares of the picture: left, right, top, foot. */
  edges: readonly [number, number, number, number];
  ink: string;
  lettering: number;
}

const SHOTS: Readonly<Record<ProductCode, Shot>> = {
  CUP_PAPER_WHITE: {
    src: "/landing/A1-1.webp",
    edges: [0.182, 0.809, 0.212, 0.905],
    ink: "var(--print-brick)",
    lettering: 38,
  },
  CUP_KRAFT: {
    src: "/landing/A1-2.webp",
    edges: [0.201, 0.787, 0.206, 0.893],
    ink: "var(--print-coffee)",
    lettering: 36,
  },
  CUP_PET: {
    src: "/landing/A1-3.webp",
    edges: [0.189, 0.811, 0.223, 0.88],
    ink: "var(--stock-paper)",
    lettering: 32,
  },
  CUP_PP: {
    src: "/landing/A1-4.webp",
    edges: [0.212, 0.781, 0.199, 0.895],
    ink: "var(--print-brick)",
    lettering: 32,
  },
  BAG_KRAFT_BROWN: {
    src: "/landing/A1-5.webp",
    edges: [0.14, 0.855, 0.067, 0.922],
    ink: "var(--print-coffee)",
    lettering: 50,
  },
  BAG_KRAFT_WHITE: {
    src: "/landing/A1-6.webp",
    edges: [0.169, 0.832, 0.093, 0.919],
    ink: "var(--print-moss)",
    lettering: 47,
  },
};

const percent = (share: number) => `${(share * 100).toFixed(3)}%`;

/**
 * One product as it is delivered, printed with the sample name. The box is exactly the product, rim to foot and edge to
 * edge, so products of different photographs stand on one line; only the shadow falls outside it. `className` gives the
 * height, the width follows.
 */
export function ProductFigure({
  code,
  alt,
  className,
  sizes = "30rem",
  priority = false,
  src,
  slipped,
  turning,
}: {
  code: ProductCode;
  /** Empty when words beside the picture already name it. */
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** Another photograph of the same product, taken from the same place. */
  src?: string;
  /** A print out of its place: where it went, and the wall of the product, past which there is nothing to print on. */
  slipped?: { by: CSSProperties; wall: string };
  /** The cup turns a little with the scroll: its print goes round, the photograph stays. */
  turning?: boolean;
}) {
  const shot = SHOTS[code];
  const [left, right, top, foot] = shot.edges;
  const width = right - left;
  const height = foot - top;
  const artwork = (
    <ProductPrint
      code={code}
      name={SAMPLE_NAME}
      ink={shot.ink}
      size={shot.lettering}
      turning={turning ?? false}
    />
  );
  return (
    <span
      className={cn("relative block", turning && "m-scene", className)}
      style={{ aspectRatio: `${(width * 4).toFixed(3)} / ${(height * 5).toFixed(3)}` }}
    >
      <span
        className="absolute block"
        style={{
          width: percent(1 / width),
          height: percent(1 / height),
          left: percent(-left / width),
          top: percent(-top / height),
        }}
      >
        <Image src={src ?? shot.src} alt={alt} fill priority={priority} sizes={sizes} />
        {slipped ? (
          <span className="absolute inset-0 mix-blend-multiply" style={{ clipPath: slipped.wall }}>
            <span className="m-happen absolute inset-0" style={slipped.by}>
              {artwork}
            </span>
          </span>
        ) : (
          artwork
        )}
      </span>
    </span>
  );
}

/** What a picture of a product shows, for a reader who does not see it. */
export const productAlt = (name: string) => `${name} in chữ ${SAMPLE_NAME}`;
