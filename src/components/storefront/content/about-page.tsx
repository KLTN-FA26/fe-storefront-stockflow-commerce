import Image from "next/image";

import { cn } from "@/lib/cn";
import { ABOUT, ABOUT_PICTURE } from "@/content/pages/about";

import { contentContainer, UpdatedLine } from "./page-frame";
import { ReadingBody, type SlotRenderer } from "./reading-page";
import { Unbroken } from "./unbroken";

/** The about page: one sentence saying what the company does, over the place where it does it. */
export function AboutPage({ slots }: { slots: Readonly<Record<string, SlotRenderer>> }) {
  const { title, summary, updated } = ABOUT;
  return (
    <div data-tone="slate" className="bg-bg-surface text-ink-primary">
      <header className="bg-stock-ink text-stock-paper">
        <div className={cn(contentContainer, "pt-9 pb-10")}>
          <h1 className="text-lg leading-7 font-semibold">{title}</h1>
          <p className="heading-serif mt-2 max-w-[76rem] text-[3.5rem] leading-[4.125rem]">
            <Unbroken text={summary[0] ?? ""} />
          </p>
        </div>
        <div className="relative h-[clamp(24rem,calc(100svh-var(--header-h)-15.25rem),40rem)]">
          <Image
            src={ABOUT_PICTURE.src}
            alt={ABOUT_PICTURE.alt}
            fill
            priority
            sizes="100vw"
            className="object-cover object-[50%_66%]"
          />
        </div>
      </header>
      <ReadingBody content={ABOUT} slots={slots} />
      <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
    </div>
  );
}
