import Image from "next/image";

import { cn } from "@/lib/cn";

import { ProductPrint, SAMPLE_NAME } from "./product-print";

import type { ProductCode } from "@/content/pages/products";

interface Shot {
  src: string;
  /** The product's own edges on its photograph (4:5), in shares of the picture: left, right, top, foot. */
  edges: readonly [number, number, number, number];
  ink: 0 | 1;
}

const SHOTS: Readonly<Record<ProductCode, Shot>> = {
  CUP_PAPER_WHITE: { src: "/landing/A1-1.webp", edges: [0.182, 0.809, 0.212, 0.905], ink: 0 },
  CUP_KRAFT: { src: "/landing/A1-2.webp", edges: [0.201, 0.787, 0.206, 0.893], ink: 1 },
  CUP_PET: { src: "/landing/A1-3.webp", edges: [0.189, 0.811, 0.223, 0.88], ink: 0 },
  CUP_PP: { src: "/landing/A1-4.webp", edges: [0.212, 0.781, 0.199, 0.895], ink: 1 },
  BAG_KRAFT_BROWN: { src: "/landing/A1-5.webp", edges: [0.14, 0.855, 0.067, 0.922], ink: 0 },
  BAG_KRAFT_WHITE: { src: "/landing/A1-6.webp", edges: [0.169, 0.832, 0.093, 0.919], ink: 1 },
};

const percent = (share: number) => `${(share * 100).toFixed(3)}%`;

/** The same product already printed, for the first frame, before the page's script draws it. */
const printed = (code: ProductCode) =>
  `/print/product-${code.toLowerCase().replaceAll("_", "-")}.webp`;

/**
 * One product as it is delivered, printed with the sample name. The box is exactly the product, rim to foot and edge to
 * edge, so products of different photographs stand on one line; only the shadow and the likeness in the shelf fall
 * outside it. `className` gives the height, the width follows.
 */
export function ProductFigure({
  code,
  alt,
  className,
  sizes = "30rem",
  priority = false,
  scrolls = false,
  slip = 0,
  dent = 0,
}: {
  code: ProductCode;
  /** Empty when words beside the picture already name it. */
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
  /** The cup turns slowly as its section passes. */
  scrolls?: boolean;
  /** What went wrong with it, 0 to 1: the print out of its place, the wall crushed. */
  slip?: number;
  dent?: number;
}) {
  const shot = SHOTS[code];
  const [left, right, top, foot] = shot.edges;
  const width = right - left;
  const height = foot - top;
  return (
    <span
      data-product=""
      className={cn("relative block", className)}
      style={{ aspectRatio: `${(width * 4).toFixed(3)} / ${(height * 5).toFixed(3)}` }}
    >
      <span
        className="pointer-events-none absolute block"
        style={{
          width: percent(1 / width),
          height: percent(1 / height),
          left: percent(-left / width),
          top: percent(-top / height),
        }}
      >
        <ProductPrint
          code={code}
          src={shot.src}
          ink={shot.ink}
          shelf
          scrolls={scrolls}
          slip={slip}
          dent={dent}
        />
        <span className="absolute inset-x-0 top-0 block h-[115.556%] peer-data-drawn:opacity-0">
          <Image src={printed(code)} alt={alt} fill priority={priority} sizes={sizes} />
        </span>
      </span>
    </span>
  );
}

/** What a picture of a product shows, for a reader who does not see it. */
export const productAlt = (name: string) => `${name} in chữ ${SAMPLE_NAME}`;
