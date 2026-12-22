import Image from "next/image";

import { cn } from "@/lib/cn";

import { ProductFigure } from "./product-figure";

import type { ProcessThing } from "@/content/types";

/** Two corners and a border: the artwork as it lies selected in a design tool, before there is anything to hold. */
function File() {
  return (
    <span className="relative -mb-[13%] block">
      <Image
        src="/print/proof-2.webp"
        alt=""
        width={1240}
        height={1600}
        className="w-full [clip-path:inset(8%_11%_17%_11%)]"
      />
      <span className="border-stock-paper absolute inset-x-[11%] top-[8%] bottom-[17%] border-2">
        {[
          "-top-1.5 -left-1.5",
          "-top-1.5 -right-1.5",
          "-bottom-1.5 -left-1.5",
          "-right-1.5 -bottom-1.5",
        ].map((corner) => (
          <span key={corner} className={cn("bg-stock-paper absolute size-3", corner)} />
        ))}
      </span>
    </span>
  );
}

/** The last page of a contract: its clauses, and the two places to sign. */
function Contract() {
  return (
    <svg viewBox="0 0 210 270" className="block w-full">
      <path d="M0 0H210V270H0Z" fill="var(--stock-white)" />
      <text
        x="105"
        y="36"
        textAnchor="middle"
        fontSize="19"
        fill="var(--stock-ink)"
        className="[font-family:var(--font-public-serif)] font-semibold [font-stretch:75%]"
      >
        HỢP ĐỒNG
      </text>
      <path
        d="M24 62H186M24 74H186M24 86H142M24 108H186M24 120H186M24 132H168M24 154H186M24 166H120"
        stroke="var(--stock-ink)"
        strokeOpacity="0.35"
        strokeWidth="3"
      />
      <path
        d="M24 196H94V240H24ZM116 196H186V240H116Z"
        fill="none"
        stroke="var(--print-moss)"
        strokeWidth="2"
      />
      <path
        d="M34 226C42 204 48 206 46 220S58 208 62 216 74 222 84 212M126 222C136 200 142 204 138 224S152 210 156 218 168 214 176 220"
        fill="none"
        stroke="var(--print-indigo)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

const PICTURES: Readonly<
  Record<"sheet" | "carton" | "truck", { src: string; width: number; height: number }>
> = {
  sheet: { src: "/print/sheet-fan.webp", width: 2600, height: 1330 },
  carton: { src: "/print/carton.webp", width: 1500, height: 1080 },
  truck: { src: "/landing/cut/t1-truck-side.webp", width: 2800, height: 1400 },
};

/** What the order is at a step: a file, a signed page, a printed sheet, a cup, a carton, a truck. */
export function Thing({ thing, className }: { thing: ProcessThing; className?: string }) {
  if (thing === "cup") {
    return (
      <span className={cn("block", className)}>
        <ProductFigure code="CUP_PAPER_WHITE" alt="" className="w-full" sizes="20rem" />
      </span>
    );
  }
  return (
    <span className={cn("block [filter:drop-shadow(var(--sh-leaf))]", className)}>
      {thing === "file" ? (
        <File />
      ) : thing === "contract" ? (
        <Contract />
      ) : (
        <Image {...PICTURES[thing]} alt="" sizes="36rem" className="h-auto w-full" />
      )}
    </span>
  );
}
