import Image from "next/image";

import { cn } from "@/lib/cn";
import { ABOUT, ABOUT_PICTURE } from "@/content/pages/about";

import { CartonFigure, ProductRow } from "./about-figures";
import { LampUp } from "./lamp-lit";
import { openingHeight } from "./opening";
import { contentContainer, ReadingStretch, ClosingLinks } from "./page-frame";
import { ReadingBody, type SlotRenderer } from "./reading-page";
import { Unbroken } from "./unbroken";

/** The about page: one sentence saying what the company does, over the place where it does it: the lamps of the hall
 * are turned on as the page opens. */
export function AboutPage({ slots }: { slots: Readonly<Record<string, SlotRenderer>> }) {
  const { title, summary, updated } = ABOUT;
  return (
    <div data-ground="slate" className="bg-bg-surface text-ink-primary">
      <header
        data-stop=""
        className={cn(openingHeight, "bg-stock-ink text-stock-paper flex flex-col")}
      >
        <div className={cn(contentContainer, "shrink-0 pt-9 pb-10")}>
          <h1 className="text-sub font-semibold">{title}</h1>
          <p className="heading-page text-chapter mt-2 max-w-[calc(76*var(--u))]">
            <Unbroken text={summary[0] ?? ""} />
          </p>
        </div>
        <div className="relative flex-1">
          <Image
            src={ABOUT_PICTURE.src}
            alt={ABOUT_PICTURE.alt}
            fill
            priority
            sizes="100vw"
            className="object-cover object-[50%_54%]"
          />
          <LampUp />
        </div>
      </header>
      <ReadingStretch>
        <ReadingBody
          content={ABOUT}
          slots={slots}
          figures={{ products: <ProductRow />, carton: <CartonFigure /> }}
        />
      </ReadingStretch>
      <ClosingLinks links={ABOUT.related} updated={updated} />
    </div>
  );
}
