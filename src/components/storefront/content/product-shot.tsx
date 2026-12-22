import Image from "next/image";

import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";

import { ProductPrint, type InkName } from "./product-print";

import type { ProductCode } from "@/content/pages/products";

interface Shot {
  src: string;
  /** Where the product begins and ends on its photograph, from the top, in shares of the picture's height. */
  top: number;
  foot: number;
  ink: InkName;
  wrap?: boolean;
}

const SHOTS: Readonly<Record<ProductCode, Shot>> = {
  CUP_PAPER_WHITE: {
    src: "/landing/A1-1.webp",
    top: 0.212,
    foot: 0.905,
    ink: "Đỏ gạch",
    wrap: true,
  },
  CUP_KRAFT: {
    src: "/landing/A1-2.webp",
    top: 0.206,
    foot: 0.893,
    ink: "Nâu cà phê",
  },
  CUP_PET: {
    src: "/landing/A1-3.webp",
    top: 0.223,
    foot: 0.88,
    ink: "Trắng",
  },
  CUP_PP: {
    src: "/landing/A1-4.webp",
    top: 0.199,
    foot: 0.895,
    ink: "Đỏ gạch",
  },
  BAG_KRAFT_BROWN: {
    src: "/landing/A1-5.webp",
    top: 0.067,
    foot: 0.922,
    ink: "Nâu cà phê",
  },
  BAG_KRAFT_WHITE: {
    src: "/landing/A1-6.webp",
    top: 0.093,
    foot: 0.919,
    ink: "Xanh rêu",
  },
};

/** How much of the scene's height the product itself takes, the rest being air above and below it. */
const SHARE = 0.72;

const percent = (share: number) => `${(share * 100).toFixed(2)}%`;

/** One product as it is delivered, printed with the sample name, in the middle of the frame it is put in. */
export function ProductShot({
  code,
  name,
  priority = false,
}: {
  code: ProductCode;
  name: string;
  priority?: boolean;
}) {
  const { src, top, foot, ink, wrap = false } = SHOTS[code];
  const height = SHARE / (foot - top);
  return (
    <div
      className="absolute left-1/2 aspect-[4/5] -translate-x-1/2"
      style={{ height: percent(height), top: percent(0.5 - (height * (top + foot)) / 2) }}
    >
      <Image
        src={src}
        alt={`${name} in chữ ${DEFAULT_NAME}`}
        fill
        priority={priority}
        sizes="30rem"
        className="object-contain"
      />
      <ProductPrint code={code} src={src} name={DEFAULT_NAME} ink={ink} wrap={wrap} />
    </div>
  );
}
