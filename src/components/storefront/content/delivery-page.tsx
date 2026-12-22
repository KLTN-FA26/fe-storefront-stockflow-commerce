import Image from "next/image";

import { cn } from "@/lib/cn";
import { DELIVERY, DELIVERY_OPENING } from "@/content/pages/delivery";

import { KeyFactRow } from "./key-facts";
import { Opening, openingTitle } from "./opening";
import { contentContainer, ReadingStretch, UpdatedLine } from "./page-frame";
import { ReadingBody } from "./reading-page";
import { Unbroken } from "./unbroken";

import type { CSSProperties } from "react";

/** Where the rims are on the truck's photograph, 2800 by 1400: they turn about these points. */
const RIMS = [
  { src: "/print/truck-rim-front.webp", x: 577, y: 1104 },
  { src: "/print/truck-rim-rear.webp", x: 2045, y: 1100 },
] as const;

const share = (value: number, of: number) => `${((value / of) * 100).toFixed(3)}%`;

/** What it still rolls, of its own length, and how far its wheels, 158 of those 2800, turn on that way. */
const WAY = 0.115;
const ROLLING = {
  "--m-way": `${WAY * 100}%`,
  "--m-roll": `${((WAY * 2800) / 158) * (180 / Math.PI)}deg`,
} as CSSProperties;

/**
 * The delivery page: the company's own truck coming to a stand, and on its side what a buyer asks first, who pays for
 * the trip.
 */
export function DeliveryPage() {
  const { title, summary, key, updated } = DELIVERY;
  const { sign } = DELIVERY_OPENING;
  return (
    <div data-tone="ochre" className="bg-bg-surface text-ink-primary">
      <Opening ground="bg-ground-ochre text-stock-ink [--accent:var(--stock-ink)]">
        <div className="relative z-10 w-[19rem] pt-12">
          <h1 className={cn(openingTitle, "whitespace-nowrap")}>{title}</h1>
          <p className="text-lead mt-4 text-pretty">
            <Unbroken text={summary[0] ?? ""} />
          </p>
        </div>
        {/* The road runs past both edges of the window. */}
        <div
          aria-hidden="true"
          className="bg-stock-ink absolute bottom-0 left-1/2 h-20 w-[calc(100vw+2rem)] -translate-x-1/2"
        />
        <div
          className="m-brake big:left-[5rem] big:w-[84rem] absolute bottom-0 left-[16rem] w-[70rem]"
          style={ROLLING}
        >
          <Image
            src="/landing/cut/t1-truck-side.webp"
            alt="Xe tải thùng kín của công ty, nhìn từ bên hông"
            width={2800}
            height={1400}
            priority
            sizes="84rem"
            className="h-auto w-full"
          />
          {RIMS.map(({ src, x, y }) => (
            <Image
              key={src}
              src={src}
              alt=""
              width={198}
              height={198}
              priority
              className="m-wheel absolute h-auto"
              style={{
                left: share(x - 99, 2800),
                top: share(y - 99, 1400),
                width: share(198, 2800),
              }}
            />
          ))}
          <p className="text-stock-ink absolute top-[17.5%] left-[30%] w-[60%]">
            <span className="block text-2xl leading-8 font-medium">{sign.label}</span>
            <span className="heading-serif text-ground-wine big:text-[7.25rem] big:leading-[7.5rem] block text-[6rem] leading-[6.25rem]">
              {sign.value}
            </span>
          </p>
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
