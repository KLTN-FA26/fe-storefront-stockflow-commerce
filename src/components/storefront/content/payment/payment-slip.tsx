"use client";

import Image from "next/image";
import { useId, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";
import { PAYMENT } from "@/content/pages/payment";

import { Buyer } from "../buyer";
import { Unbroken, withUnits } from "../unbroken";
import css from "./slip.module.css";

const SLIP = PAYMENT.key;
const PAPERS = [1, 2, 3].map((part) => `/print/payment-slip-${part}.webp`);

/**
 * One slip for the whole order, perforated into the three moments it is paid at. Pressed, a part comes away along its
 * holes and what it sets going is printed large under it. The last one lies apart from the start, so that it is seen
 * that they come apart: pressed, it takes its place on the slip.
 */
export function PaymentSlip({ prints }: { prints: readonly ReactNode[] }) {
  const [pressed, setPressed] = useState<readonly number[]>([]);
  const id = useId();
  const press = (part: number) =>
    setPressed((all) => (all.includes(part) ? all.filter((one) => one !== part) : [...all, part]));
  return (
    <div>
      <p id={`${id}-how`} className="text-read mb-[calc(0.9*var(--u))]">
        <Unbroken text={SLIP.says} />
      </p>
      <ol aria-label={SLIP.name} className={css.slip}>
        {SLIP.items.map(({ moment, due, note, once, sets, href }, index) => {
          const on = pressed.includes(index);
          const Words = href ? "a" : "span";
          return (
            <li key={moment} data-pressed={on ? "" : undefined} className={css.part}>
              <Image
                src="/print/payment-slip-shadow.webp"
                alt=""
                width={630}
                height={600}
                loading="eager"
                className={css.shadow}
              />
              <button
                type="button"
                // Pressed means torn off, whichever way a part lies at first.
                aria-pressed={on !== (index === 2)}
                aria-describedby={`${id}-how ${id}-${index}`}
                onClick={() => press(index)}
                className={cn(css.paper, "text-stock-ink cursor-pointer text-left")}
              >
                <Image
                  src={PAPERS[index]!}
                  alt=""
                  width={1092}
                  height={1029}
                  loading="eager"
                  fetchPriority="high"
                  sizes="min(31vw, 55svh)"
                  className={css.sheet}
                />
                {prints[index]}
                {index === 2 ? (
                  <span
                    // The slip is named a sample as a whole.
                    aria-hidden="true"
                    className={cn("text-support absolute text-right", css.head)}
                  >
                    {SLIP.sample}
                  </span>
                ) : null}
                <span className={cn("absolute", css.words)}>
                  <span className="text-sub block font-semibold">{moment}</span>
                  <span className={cn("heading-page block", css.due)}>
                    <Unbroken text={withUnits(due)} />
                  </span>
                  <span className="text-support block">{note}</span>
                </span>
                {index === 0 ? (
                  <span className={cn("text-stock-white absolute", css.payer)}>
                    <span className="text-note block">{SLIP.payer}</span>
                    <Buyer anybody={SLIP.anybody} size={2} room={21.2} className="block" />
                  </span>
                ) : null}
              </button>
              <p id={`${id}-${index}`} className={cn(css.sets, "text-support")}>
                {once}{" "}
                <Words href={href} data-text={sets} className={cn(css.large, "heading-page")}>
                  {sets}
                </Words>
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
