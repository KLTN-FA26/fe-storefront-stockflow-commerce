import Image from "next/image";

import { Loupe } from "./loupe";

import type { MethodProcess } from "@/content/pages/print-methods";
import type { CSSProperties } from "react";

const mark = (name: string) => `/print/mark-${name}.webp`;

const SOURCE: Readonly<Record<MethodProcess, string>> = {
  SCREEN: mark("screen"),
  DRY_OFFSET: mark("dry-offset"),
  OFFSET: mark("offset"),
  FLEXO: mark("flexo"),
};

const image = {
  width: 900,
  height: 1000,
  priority: true,
  sizes: "25vw",
  className: "block h-auto w-full",
} as const;

const vars = (values: Record<`--${string}`, string>) => values as CSSProperties;

/** The dot lattice of each halftone, in shares of the picture's width: the drawings' own screens, turned 45 degrees. */
const PITCH = { OFFSET: "1.7285cqw", FLEXO: "2.6713cqw" } as const;

/** The flat colours of the dry offset drawing, light to dark, one file each. */
const COLOURS = [1, 2, 3, 4];

/** Ink dragged through the mesh by the squeegee, top to bottom in one pull. */
function ScreenMark({ alt }: { alt: string }) {
  return (
    <>
      <span className="m-ink-down block">
        <Image src={SOURCE.SCREEN} alt={alt} {...image} />
      </span>
      <span
        aria-hidden="true"
        className="m-tool absolute -inset-x-[3%] -top-2 translate-y-[108cqw] opacity-0"
      >
        <span className="bg-stock-kraft block h-3 rounded-t-[2px]" />
        <span className="bg-stock-ink mx-[2%] block h-2" />
        <span className="bg-print-brick mx-[2%] block h-1" />
      </span>
    </>
  );
}

/** One flat colour after another, each beside the last. */
function DryOffsetMark({ alt }: { alt: string }) {
  return (
    <span role="img" aria-label={alt} className="relative block aspect-[9/10]">
      {COLOURS.map((colour, index) => (
        <span
          key={colour}
          className="m-ink-across absolute inset-0"
          style={vars({ "--m-wait": `${80 + index * 190}ms` })}
        >
          <Image src={mark(`dry-offset-${colour}`)} alt="" {...image} />
        </span>
      ))}
    </span>
  );
}

/** Tone out of dots: they come up from nothing until they are the size the drawing has. */
function HalftoneMark({ code, alt }: { code: "OFFSET" | "FLEXO"; alt: string }) {
  return (
    <span
      className="m-dots block"
      style={vars({ "--m-pitch": PITCH[code], "--m-wait": code === "OFFSET" ? "160ms" : "260ms" })}
    >
      <Image src={SOURCE[code]} alt={alt} {...image} />
    </span>
  );
}

/**
 * The picture of the page as one method prints it. It is printed when the page opens, in that method's own way, and a
 * loupe shows what its ink is made of.
 */
export function PrintMark({ code, alt }: { code: MethodProcess; alt: string }) {
  return (
    <Loupe src={SOURCE[code]}>
      <div className="mix-blend-multiply">
        {code === "SCREEN" ? <ScreenMark alt={alt} /> : null}
        {code === "DRY_OFFSET" ? <DryOffsetMark alt={alt} /> : null}
        {code === "OFFSET" || code === "FLEXO" ? <HalftoneMark code={code} alt={alt} /> : null}
      </div>
    </Loupe>
  );
}
