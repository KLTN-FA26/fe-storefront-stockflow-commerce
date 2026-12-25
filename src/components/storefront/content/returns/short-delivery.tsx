import Image from "next/image";

import { RETURNS } from "@/content/pages/returns";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { Unbroken } from "../unbroken";

/** What the tolerance means in cartons, on either side of it, and what is done in each case. */
export function ShortDelivery() {
  const { id, title, lead, cases, name, alt, foot } = RETURNS.short;
  return (
    <section
      id={id}
      data-band=""
      aria-labelledby={`${id}-title`}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(
          contentContainer,
          "page-screen flex flex-col justify-between pt-[calc(2.8*var(--u))] pb-[calc(2.6*var(--u))]",
        )}
      >
        <div className="grid grid-cols-2 items-baseline gap-x-[calc(4*var(--u))]">
          <h2 id={`${id}-title`} className="heading-page text-chapter">
            {title}
          </h2>
          <p className="text-read text-pretty">
            <Unbroken text={lead} />
          </p>
        </div>
        <div className="mt-[calc(2.4*var(--u))] grid flex-1 grid-cols-2 grid-rows-[minmax(calc(13*var(--u)),1fr)_auto_auto] gap-x-[calc(4*var(--u))]">
          {/* The floor: its far edge runs behind the stacks, and what is said stands on it. */}
          <div className="col-span-2 col-start-1 row-span-2 row-start-2 mx-[-100vw] mt-[calc(-3.4*var(--u))] mb-[calc(-2.6*var(--u))] bg-[color-mix(in_oklab,var(--bg-surface),var(--stock-ink)_14%)]" />
          <ul className="contents">
            {cases.map(({ missing, then, text }, index) => (
              <li
                key={missing}
                className={cn(
                  "relative row-span-2 row-start-1 grid grid-rows-subgrid",
                  index === 0 ? "col-start-1" : "col-start-2",
                )}
              >
                {/* As large as the window leaves room for. The stack fills 8 to 89 of 100 of its picture's width, 6 to
                    97 of its height; the rest is its shadow. */}
                <div className="relative h-full max-h-[calc(28*var(--u))] self-end">
                  <Image
                    src={`/print/cartons-short-${missing}.webp`}
                    alt={alt(missing)}
                    width={1500}
                    height={1072}
                    sizes="(min-aspect-ratio: 21/10) 27vw, 37vw"
                    className="absolute top-[-6.6%] left-0 h-[110.3%] w-auto max-w-none translate-x-[-8.2%]"
                  />
                </div>
                <div className="pt-[calc(0.6*var(--u))]">
                  <p className="text-lead">{name(missing)}</p>
                  <h3 className="heading-page text-chapter">{then}</h3>
                  <p className="text-read mt-2 text-balance">
                    <Unbroken text={text} />
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-support relative col-span-2 col-start-1 row-start-3 mt-[calc(1.4*var(--u))] text-pretty">
            <Unbroken text={foot} />
          </p>
        </div>
      </div>
    </section>
  );
}
