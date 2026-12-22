import Image from "next/image";

import { cn } from "@/lib/cn";
import { ABOUT, ABOUT_PICTURE } from "@/content/pages/about";

import { LampUp } from "./lamp-lit";
import { openingHeight } from "./opening";
import { contentContainer, ReadingStretch, UpdatedLine } from "./page-frame";
import { ReadingBody, type SlotRenderer } from "./reading-page";
import { Unbroken } from "./unbroken";

/** The about page: one sentence saying what the company does, over the place where it does it: the lamps of the hall
 * are turned on as the page opens. */
export function AboutPage({ slots }: { slots: Readonly<Record<string, SlotRenderer>> }) {
  const { title, summary, updated } = ABOUT;
  return (
    <div data-tone="slate" className="bg-bg-surface text-ink-primary">
      <header
        data-stop=""
        className={cn(openingHeight, "bg-stock-ink text-stock-paper flex flex-col")}
      >
        <div className={cn(contentContainer, "shrink-0 pt-9 pb-10")}>
          <h1 className="text-lg leading-7 font-semibold">{title}</h1>
          <p className="heading-serif mt-2 max-w-[calc(76*var(--u))] text-[length:calc(3.5*var(--u))] leading-[calc(4.125*var(--u))]">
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
            className="object-cover object-[50%_66%]"
          />
          <LampUp />
        </div>
      </header>
      <ReadingStretch>
        <ReadingBody content={ABOUT} slots={slots} />
        <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
      </ReadingStretch>
    </div>
  );
}
