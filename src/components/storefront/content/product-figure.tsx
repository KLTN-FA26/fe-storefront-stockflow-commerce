import Image from "next/image";

import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";
import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { PICTURE } from "@/components/storefront/home/showcase-print";
import { productAnchor, type ProductCode } from "@/content/pages/products";
import { cn } from "@/lib/cn";

import { ProductPrint } from "./product-print";

import type { CSSProperties } from "react";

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
  BOWL_KRAFT: { src: "/landing/A1-7.webp", edges: [0.15, 0.85, 0.574, 0.9], ink: 1 },
  BOX_WHITE: { src: "/landing/A1-8.webp", edges: [0.15, 0.85, 0.629, 0.9], ink: 0 },
  BAG_KRAFT_BROWN: { src: "/landing/A1-5.webp", edges: [0.14, 0.855, 0.067, 0.922], ink: 0 },
  BAG_KRAFT_WHITE: { src: "/landing/A1-6.webp", edges: [0.169, 0.832, 0.093, 0.919], ink: 1 },
};

const percent = (share: number) => `${(share * 100).toFixed(3)}%`;

/** Where the print begins and ends on the picture with its strip of floor, for the press that goes down it. */
function wallOf(code: ProductCode): CSSProperties {
  const look = PRODUCT_LOOKS[code]!;
  const { top, bottom } = look.shape === "BAG" ? look.panel : look.wall;
  const tall = 1 + PICTURE.floor / PICTURE.height;
  return {
    ["--wall-top" as string]: percent(top / tall),
    ["--wall-foot" as string]: percent((bottom + 0.02) / tall),
  };
}

/**
 * One product as it is delivered, printed with the sample name. The box is exactly the product, rim to foot and edge to
 * edge, so products of different photographs stand on one line; only the shadow falls outside it. `className` gives the
 * height, the width follows.
 */
export function ProductFigure({
  code,
  alt,
  className,
  sizes = "35rem",
  eager = false,
  first = false,
  damage,
  opens = false,
}: {
  code: ProductCode;
  /** Empty when words beside the picture already name it. */
  alt: string;
  className?: string;
  sizes?: string;
  /** It stands in the window the page opens on; `first`: nothing there is larger. */
  eager?: boolean;
  first?: boolean;
  /** What went wrong with it: the print out of its place, or the wall crushed. Shown on the kraft cup. */
  damage?: "slipped" | "dented";
  /** It is printed as the page opens: its picture holds the bare product too, over the printed one. */
  opens?: boolean;
}) {
  const shot = SHOTS[code];
  const [left, right, top, foot] = shot.edges;
  const width = right - left;
  const height = foot - top;
  const name = [productAnchor(code), damage].filter(Boolean).join("-");
  const picture = {
    src: `/print/${opens ? "shelf" : "product"}-${name}.webp`,
    fill: true,
    sizes,
    loading: eager ? ("eager" as const) : ("lazy" as const),
  };
  // The canvas takes the place of whatever is under it.
  const under = "absolute inset-x-0 top-0 block h-[115.556%] peer-data-drawn:opacity-0";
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
          ...(opens ? wallOf(code) : undefined),
        }}
      >
        <ProductPrint
          code={code}
          src={shot.src}
          ink={shot.ink}
          slip={damage === "slipped" ? 1 : 0}
          dent={damage === "dented" ? 1 : 0}
        />
        <span data-printed="" className={under}>
          <Image
            {...picture}
            alt={alt}
            className={cn(opens && "object-cover object-bottom")}
            {...(first ? { fetchPriority: "high" as const } : undefined)}
          />
        </span>
        {opens ? (
          <span data-bare="" className={under}>
            <Image {...picture} alt="" className="object-cover object-top" />
          </span>
        ) : null}
      </span>
    </span>
  );
}

/** What a picture of a product shows, for a reader who does not see it. */
export const productAlt = (name: string) => `${name} in chữ ${DEFAULT_NAME}`;
