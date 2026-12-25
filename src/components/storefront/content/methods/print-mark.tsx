import Image from "next/image";

import { cn } from "@/lib/cn";

import css from "./methods.module.css";

import type { MethodProcess } from "@/content/pages/print-methods";
import type { CSSProperties } from "react";

const mark = (name: string) => `/print/mark-${name}.webp`;

/** The whole picture as each method prints it. */
export const MARK: Readonly<Record<MethodProcess, string>> = {
  SCREEN: mark("screen"),
  DRY_OFFSET: mark("dry-offset"),
  OFFSET: mark("offset"),
  FLEXO: mark("flexo"),
};

/** The same file serves the opening and the camera on its way to the near view (skins.tsx). */
export const markImage = {
  width: 900,
  height: 1000,
  loading: "eager",
  fetchPriority: "high",
  sizes: "25vw",
} as const;
const image = { ...markImage, className: "block h-auto w-full" };

const vars = (values: Record<`--${string}`, string>) => values as CSSProperties;

/** The flat colours of the dry offset drawing, light to dark, one file each. */
const COLOURS = [1, 2, 3, 4];

const SCREEN_PULL = vars({ "--m-pass": "1200ms", "--m-wait": "200ms" });

/** Ink dragged through the mesh by the squeegee, top to bottom in one pull. */
function ScreenMark({ alt }: { alt: string }) {
  return (
    <>
      <span className="m-ink-down block" style={SCREEN_PULL}>
        <Image src={MARK.SCREEN} alt={alt} {...image} />
      </span>
      <span
        aria-hidden="true"
        className="m-tool absolute -inset-x-[3%] -top-2 translate-y-[108cqw] opacity-0"
        style={SCREEN_PULL}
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
          style={vars({ "--m-wait": `${200 + index * 330}ms`, "--m-pass": "470ms" })}
        >
          <Image src={mark(`dry-offset-${colour}`)} alt="" {...image} />
        </span>
      ))}
    </span>
  );
}

/** What each of the three inks of a colour print leaves of the picture: put together they are the picture. */
const SEPARATIONS = [
  { ink: "yellow", matrix: "0 0 0 0 1  0 0 0 0 1  0 0 1 0 0  0 0 0 1 0" },
  { ink: "magenta", matrix: "0 0 0 0 1  0 1 0 0 0  0 0 0 0 1  0 0 0 1 0" },
  { ink: "cyan", matrix: "1 0 0 0 0  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" },
];

/**
 * Tone out of dots, laid by one roller after another: yellow, then magenta, then cyan over them. A sheet of offset
 * takes them from the top, a web of flexo as it runs through.
 */
function HalftoneMark({ code, alt }: { code: "OFFSET" | "FLEXO"; alt: string }) {
  const id = `ink-${code.toLowerCase()}`;
  return (
    <span role="img" aria-label={alt} className="relative isolate block aspect-[9/10]">
      <svg aria-hidden="true" className="absolute size-0">
        {SEPARATIONS.map(({ ink, matrix }) => (
          <filter key={ink} id={`${id}-${ink}`} colorInterpolationFilters="sRGB">
            <feColorMatrix values={matrix} />
          </filter>
        ))}
      </svg>
      {SEPARATIONS.map(({ ink }, index) => (
        <span
          key={ink}
          className={cn(
            "absolute inset-0 mix-blend-multiply",
            code === "OFFSET" ? "m-ink-down" : "m-ink-across",
          )}
          style={vars({
            "--m-pass": "620ms",
            "--m-pace": "var(--m-pull)",
            "--m-wait": `${200 + index * 420}ms`,
          })}
        >
          <span className="block" style={{ filter: `url(#${id}-${ink})` }}>
            <Image src={MARK[code]} alt="" {...image} />
          </span>
        </span>
      ))}
    </span>
  );
}

/** The picture of the page as one method prints it: it is printed when the page opens, in that method's own way. */
export function PrintMark({ code, alt }: { code: MethodProcess; alt: string }) {
  return (
    <div
      data-mark={code}
      className={cn(css.mark, "[container-type:inline-size] relative mix-blend-multiply")}
    >
      {code === "SCREEN" ? <ScreenMark alt={alt} /> : null}
      {code === "DRY_OFFSET" ? <DryOffsetMark alt={alt} /> : null}
      {code === "OFFSET" || code === "FLEXO" ? <HalftoneMark code={code} alt={alt} /> : null}
    </div>
  );
}
