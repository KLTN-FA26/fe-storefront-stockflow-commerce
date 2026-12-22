import Image from "next/image";

import { cn } from "@/lib/cn";
import { MATERIALS, STOCK_GROUNDS, type StockGround } from "@/content/pages/materials";

import { ContentSection } from "./content-section";
import { openingTitle } from "./opening";
import { contentContainer, RelatedLinks, UpdatedLine } from "./page-frame";
import { RichText } from "./rich-text";

import type { ReactNode } from "react";

/** Each ground as a surface, and what the same two inks need on it: plastic takes white as a third one. */
const SURFACES: Readonly<
  Record<
    StockGround["code"],
    { className: string; texture?: string; print: string; film?: boolean }
  >
> = {
  WHITE: {
    className: "bg-stock-white",
    texture: "/print/stock-white.webp",
    print: "/print/ground-print.webp",
  },
  KRAFT: {
    className: "bg-stock-kraft",
    texture: "/print/stock-kraft.webp",
    print: "/print/ground-print.webp",
  },
  CLEAR: { className: "bg-stock-clear", print: "/print/ground-print-white.webp", film: true },
};

/** The left edge of the page's column, for a surface that starts at the window's. */
const pageEdge = "pl-[max(var(--page-x),calc((100vw-var(--page-w))/2+var(--page-x)))]";

const fill = { fill: true, priority: true, sizes: "34vw" } as const;

/**
 * One print running over the three grounds from edge to edge. Paper and kraft take the ink in, so what is bare shows
 * their own colour; on clear plastic the ink lies on top and the white has to be printed.
 */
function Surface({ ground, first }: { ground: StockGround; first: boolean }) {
  const { className, texture, print, film } = SURFACES[ground.code];
  return (
    <li className={cn("text-stock-ink relative flex flex-col justify-end", className)}>
      {texture ? <Image src={texture} alt="" {...fill} className="object-cover" /> : null}
      <Image
        src={print}
        alt=""
        {...fill}
        className={cn("object-fill", !film && "mix-blend-multiply")}
      />
      {film ? (
        // Light lying across the plastic, over the ink and the bare film alike.
        <span
          aria-hidden="true"
          className="bg-stock-white/12 absolute inset-0 [clip-path:polygon(62%_0,84%_0,58%_100%,36%_100%)]"
        />
      ) : null}
      <div className={cn("relative h-[13rem] pr-8 pl-8", first && pageEdge)}>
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
    <div data-tone="wine" className="bg-bg-surface text-ink-primary">
      <header
        id={MATERIALS.inks.id}
        className="relative scroll-mt-[var(--header-h)] overflow-clip [--accent:var(--stock-ink)]"
      >
        <div className="text-stock-paper absolute inset-x-0 top-0 z-10 grid grid-cols-3 items-start pt-9">
          <h1 className={cn(openingTitle, pageEdge)}>{MATERIALS.title}</h1>
          <p className="text-lead col-span-2 max-w-[40rem] pt-3 pl-8 text-pretty">
            {MATERIALS.summary[0]}
          </p>
        </div>
        <ul
          aria-label={MATERIALS.inks.title}
          className="grid min-h-[clamp(36rem,calc(100svh-var(--header-h)),46rem)] grid-cols-3"
        >
          {STOCK_GROUNDS.map((ground, index) => (
            <Surface key={ground.code} ground={ground} first={index === 0} />
          ))}
        </ul>
      </header>
      <div className={cn(contentContainer, "pt-14 pb-16")}>
        <p className="text-ink-tertiary text-note mb-10">{MATERIALS.inks.note}</p>
        <ContentSection id={MATERIALS.goods.id} title={MATERIALS.goods.title} plain>
          {goods}
        </ContentSection>
      </div>
      <RelatedLinks links={MATERIALS.related} />
      <UpdatedLine date={MATERIALS.updated} className={cn(contentContainer, "pb-10")} />
    </div>
  );
}
