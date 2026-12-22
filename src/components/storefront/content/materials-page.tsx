import Image from "next/image";

import { cn } from "@/lib/cn";
import { MATERIALS, STOCK_GROUNDS, type StockGround } from "@/content/pages/materials";

import { ContentSection } from "./content-section";
import { openingHeight, openingTitle } from "./opening";
import { ClosingLinks, contentContainer, UpdatedLine } from "./page-frame";
import { RichText } from "./rich-text";

import type { ReactNode } from "react";

/** Each ground as a surface, and what the same two inks need on it: plastic takes white as a third one. */
const SURFACES: Readonly<
  Record<
    StockGround["code"],
    { className: string; texture?: string; first: string; film?: boolean }
  >
> = {
  WHITE: {
    className: "bg-stock-white",
    texture: "/print/stock-white.webp",
    first: "/print/ground-ink-1.webp",
  },
  KRAFT: {
    className: "bg-stock-kraft",
    texture: "/print/stock-kraft.webp",
    first: "/print/ground-ink-1.webp",
  },
  CLEAR: { className: "bg-stock-clear", first: "/print/ground-ink-1-white.webp", film: true },
};

/** The left edge of the page's column, for a surface that starts at the window's. */
const pageEdge = "pl-[max(var(--page-x),calc((100vw-var(--page-w))/2+var(--page-x)))]";

const fill = { fill: true, priority: true, sizes: "34vw" } as const;

/** The second ink runs over the three grounds in one pass of the roller, this long over each, in ms. */
const PASS = 520;

/**
 * One print running over the three grounds from edge to edge. The first ink is on; the second is laid as the page
 * opens, the same green over each ground and a different one on each. Paper and kraft take the ink in, so what is bare shows
 * their own colour; on clear plastic the ink lies on top and the white has to be printed.
 */
function Surface({ ground, index }: { ground: StockGround; index: number }) {
  const { className, texture, first, film } = SURFACES[ground.code];
  return (
    <li className={cn("text-stock-ink relative flex flex-col justify-end", className)}>
      {texture ? <Image src={texture} alt="" {...fill} className="object-cover" /> : null}
      <Image
        src={first}
        alt=""
        {...fill}
        className={cn("object-fill", !film && "mix-blend-multiply")}
      />
      <Image
        src="/print/ground-ink-2.webp"
        alt=""
        {...fill}
        className={cn("m-ink-across object-fill", !film && "mix-blend-multiply")}
        style={{
          ["--m-pass" as string]: `${PASS}ms`,
          ["--m-wait" as string]: `${350 + index * PASS}ms`,
        }}
      />
      {film ? (
        // Light lying across the plastic, over the ink and the bare film alike.
        <span
          aria-hidden="true"
          className="bg-stock-white/12 absolute inset-0 [clip-path:polygon(62%_0,84%_0,58%_100%,36%_100%)]"
        />
      ) : null}
      <div className={cn("relative h-[13rem] pr-8 pl-8", index === 0 && pageEdge)}>
        <h2 className="heading-serif text-[2.25rem] leading-[2.75rem]">{ground.name}</h2>
        <p className="text-[0.9375rem] leading-6 font-semibold">{ground.goods}</p>
        <p className="mt-1.5 text-[0.9375rem] leading-6 text-pretty">
          <RichText text={ground.text} />
        </p>
      </div>
    </li>
  );
}

/** The materials page: what a ground does to a print, shown at the size of the window, then the goods and methods. */
export function MaterialsPage({ goods }: { goods: ReactNode }) {
  return (
    <div data-ground="wine" className="bg-bg-surface text-ink-primary">
      <header
        id={MATERIALS.inks.id}
        data-stop=""
        className="relative scroll-mt-[var(--header-h)] overflow-clip [--accent:var(--stock-ink)]"
      >
        <div className="text-stock-paper absolute inset-x-0 top-0 z-10 grid grid-cols-3 items-start pt-9">
          <h1 className={cn(openingTitle, pageEdge)}>{MATERIALS.title}</h1>
          <p className="text-lead col-span-2 max-w-[40rem] pt-3 pl-8 text-pretty">
            {MATERIALS.summary[0]}
          </p>
        </div>
        <ul aria-label={MATERIALS.inks.title} className={cn(openingHeight, "grid grid-cols-3")}>
          {STOCK_GROUNDS.map((ground, index) => (
            <Surface key={ground.code} ground={ground} index={index} />
          ))}
        </ul>
      </header>
      <div data-stop="" className="page-screen flex flex-col justify-center">
        <div className={cn(contentContainer, "py-10")}>
          <ContentSection id={MATERIALS.goods.id} title={MATERIALS.goods.title} plain>
            {goods}
          </ContentSection>
          <div className="mt-8 flex items-baseline justify-between gap-x-10">
            <p className="text-ink-tertiary text-note">{MATERIALS.inks.note}</p>
            <UpdatedLine date={MATERIALS.updated} />
          </div>
        </div>
      </div>
      <ClosingLinks links={MATERIALS.related} />
    </div>
  );
}
