import Image from "next/image";

import { cn } from "@/lib/cn";
import { DELIVERY, DELIVERY_OPENING } from "@/content/pages/delivery";

import { KeyFactRow } from "./key-facts";
import { Opening, openingTitle } from "./opening";
import { contentContainer, UpdatedLine } from "./page-frame";
import { ReadingBody } from "./reading-page";
import { Unbroken } from "./unbroken";

/** The delivery page: the company's own truck, and on its side what a buyer asks first, who pays for the trip. */
export function DeliveryPage() {
  const { title, summary, key, updated } = DELIVERY;
  const { sign } = DELIVERY_OPENING;
  return (
    <div data-tone="ochre" className="bg-bg-surface text-ink-primary">
      <Opening ground="bg-ground-ochre text-stock-ink [--accent:var(--stock-ink)]">
        <div className="relative z-10 w-[19rem] pt-12">
          <h1 className={openingTitle}>{title}</h1>
          <p className="text-lead mt-4 text-pretty">
            <Unbroken text={summary[0] ?? ""} />
          </p>
        </div>
        {/* The road runs past both edges of the window. */}
        <div
          aria-hidden="true"
          className="bg-stock-ink absolute bottom-0 left-1/2 h-20 w-[calc(100vw+2rem)] -translate-x-1/2"
        />
        <div className="absolute bottom-0 left-[16rem] w-[70rem]">
          <Image
            src="/landing/cut/t1-truck-side.webp"
            alt="Xe tải thùng kín của công ty, nhìn từ bên hông"
            width={2800}
            height={1400}
            priority
            sizes="70rem"
            className="h-auto w-full"
          />
          <p className="text-stock-ink absolute top-[17.5%] left-[30%] w-[60%]">
            <span className="block text-2xl leading-8 font-medium">{sign.label}</span>
            <span className="heading-serif text-ground-wine block text-[6rem] leading-[6.25rem]">
              {sign.value}
            </span>
          </p>
        </div>
      </Opening>
      {key ? <KeyFactRow facts={key} /> : null}
      <ReadingBody content={DELIVERY} />
      <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
    </div>
  );
}
