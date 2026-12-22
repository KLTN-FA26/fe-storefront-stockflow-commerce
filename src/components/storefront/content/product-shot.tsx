import Image from "next/image";
import { useId } from "react";

import { cn } from "@/lib/cn";

import type { ProductCode } from "@/content/pages/products";

/** The name printed on the pictures: the home page's own sample. */
const SAMPLE_NAME = "Hạt Nâu";

interface Look {
  src: string;
  /** The ink, a `--print-*` token or the paper white of white ink. */
  ink: string;
  /** Baseline of the name and how far its middle bows, in the 400 x 500 frame of the photograph. */
  y: number;
  bow: number;
  size: number;
  /** An all-round print: the wall of the cup in solid ink, the name left out of it. */
  wrap?: string;
  /** Ink lies on plastic as a film; paper takes it in, so the paper's shading shows through. */
  film?: boolean;
}

/** Where the print lies on each photograph, measured on the pictures (public/landing/A1-*.webp). */
const LOOKS: Readonly<Record<ProductCode, Look>> = {
  CUP_PAPER_WHITE: {
    src: "/landing/A1-1.webp",
    ink: "var(--print-brick)",
    y: 305,
    bow: 9,
    size: 48,
    wrap: "M76 128 Q198 142 319 128 L281 404 Q198 418 111 404 Z",
  },
  CUP_KRAFT: { src: "/landing/A1-2.webp", ink: "var(--print-coffee)", y: 292, bow: 9, size: 43 },
  CUP_PET: {
    src: "/landing/A1-3.webp",
    ink: "var(--stock-paper)",
    y: 300,
    bow: 8,
    size: 39,
    film: true,
  },
  CUP_PP: {
    src: "/landing/A1-4.webp",
    ink: "var(--print-brick)",
    y: 280,
    bow: 8,
    size: 39,
    film: true,
  },
  BAG_KRAFT_BROWN: {
    src: "/landing/A1-5.webp",
    ink: "var(--print-coffee)",
    y: 330,
    bow: 0,
    size: 60,
  },
  BAG_KRAFT_WHITE: {
    src: "/landing/A1-6.webp",
    ink: "var(--print-moss)",
    y: 340,
    bow: 0,
    size: 57,
  },
};

/** One product as it is delivered: the photograph with a sample name printed on it. */
export function ProductShot({
  code,
  name,
  className,
  priority = false,
}: {
  code: ProductCode;
  name: string;
  className?: string;
  priority?: boolean;
}) {
  const look = LOOKS[code];
  const line = useId();
  return (
    <div className={cn("relative aspect-[4/5]", className)}>
      <Image
        src={look.src}
        alt={`${name}, in tên mẫu`}
        fill
        priority={priority}
        sizes="30vw"
        className="object-contain"
      />
      <svg
        viewBox="0 0 400 500"
        aria-hidden="true"
        className={cn(
          "absolute inset-0 size-full",
          look.film ? "opacity-95" : "mix-blend-multiply",
        )}
      >
        {look.wrap ? <path d={look.wrap} fill={look.ink} /> : null}
        <path
          id={line}
          d={`M40 ${look.y} Q198 ${look.y + look.bow * 2} 356 ${look.y}`}
          fill="none"
        />
        <text
          fontSize={look.size}
          fill={look.wrap ? "var(--stock-paper)" : look.ink}
          textAnchor="middle"
          className="[font-family:var(--font-public-serif)] font-semibold italic [font-stretch:75%]"
        >
          <textPath href={`#${line}`} startOffset="50%">
            {SAMPLE_NAME}
          </textPath>
        </text>
      </svg>
    </div>
  );
}
