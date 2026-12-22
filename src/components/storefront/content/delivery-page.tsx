import Image from "next/image";

import { cn } from "@/lib/cn";
import { DELIVERY, DELIVERY_OPENING } from "@/content/pages/delivery";

import { KeyFactRow } from "./key-facts";
import { Opening, openingTitle } from "./opening";
import { contentContainer, ReadingStretch, UpdatedLine } from "./page-frame";
import { ReadingBody } from "./reading-page";
import { Unbroken } from "./unbroken";

import type { CSSProperties } from "react";

/** The truck's picture, and where its rims are on it: they turn about these points (`scripts/render-truck-day.mjs`). */
const TRUCK = { src: "/print/truck-side.webp", width: 2400, height: 1057 } as const;
const RIM = 192;
const RIMS = [
  { src: "/print/truck-rim-front.webp", x: 389, y: 914.5 },
  { src: "/print/truck-rim-rear.webp", x: 1731.5, y: 912.5 },
] as const;

const share = (value: number, of: number) => `${((value / of) * 100).toFixed(3)}%`;

/** What it still rolls, of its own length, and how far its wheels, 142 of those 2400, turn on that way. */
const WAY = 0.115;
const ROLLING = {
  "--m-way": `${WAY * 100}%`,
  "--m-roll": `${((WAY * TRUCK.width) / 142) * (180 / Math.PI)}deg`,
} as CSSProperties;

/**
 * The delivery page: the company's own truck coming to a stand, and over it what a buyer asks first, who pays for the
 * trip.
 */
export function DeliveryPage() {
  const { title, summary, key, updated } = DELIVERY;
  const { sign } = DELIVERY_OPENING;
  return (
    <div data-tone="ochre" className="bg-bg-surface text-ink-primary">
      <Opening
        ground="bg-ground-ochre text-stock-ink [--accent:var(--stock-ink)]"
        className="[--sign:clamp(4.5rem,11.5svh,7.75rem)]"
      >
        <div className="relative z-10 flex items-start justify-between gap-x-10 pt-10">
          <div className="w-[19rem] shrink-0">
            <h1 className={cn(openingTitle, "whitespace-nowrap")}>{title}</h1>
            <p className="text-lead mt-4 text-pretty">
              <Unbroken text={summary[0] ?? ""} />
            </p>
          </div>
          <p>
            <span className="block text-2xl leading-8 font-medium">{sign.label}</span>
            <span className="heading-serif text-ground-wine block text-[length:var(--sign)] leading-[1.2] whitespace-nowrap">
              {sign.value}
            </span>
          </p>
        </div>
        {/* The road runs past both edges of the window. */}
        <div
          aria-hidden="true"
          className="bg-stock-ink absolute bottom-0 left-1/2 h-20 w-[calc(100vw+2rem)] -translate-x-1/2"
        />
        <div
          className="m-brake absolute right-[var(--page-x)] bottom-8 w-[min(100%-2*var(--page-x),(100dvh-var(--header-h)-7.5rem-1.2*var(--sign))*2.27)] min-w-[48rem]"
          style={ROLLING}
        >
          <span
            aria-hidden="true"
            className="absolute inset-x-[2%] bottom-[-2.5%] h-[6%] bg-[radial-gradient(50%_50%_at_50%_50%,rgb(0_0_0/80%)_55%,transparent)]"
          />
          <Image
            {...TRUCK}
            alt="Xe tải thùng kín của công ty, nhìn từ bên hông, trên thùng xe in tên StockFlow"
            priority
            sizes="(min-height: 58rem) 100rem, 60rem"
            className="relative h-auto w-full"
          />
          {RIMS.map(({ src, x, y }) => (
            <Image
              key={src}
              src={src}
              alt=""
              width={RIM}
              height={RIM}
              priority
              className="m-wheel absolute h-auto"
              style={{
                left: share(x - RIM / 2, TRUCK.width),
                top: share(y - RIM / 2, TRUCK.height),
                width: share(RIM, TRUCK.width),
              }}
            />
          ))}
        </div>
      </Opening>
      <ReadingStretch>
        {key ? <KeyFactRow facts={key} /> : null}
        <ReadingBody content={DELIVERY} />
        <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
      </ReadingStretch>
    </div>
  );
}
