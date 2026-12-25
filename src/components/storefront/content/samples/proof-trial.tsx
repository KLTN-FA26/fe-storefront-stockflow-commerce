"use client";

import Image from "next/image";
import { type MouseEvent, type ReactNode, useReducer } from "react";

import { PRINT_SAMPLES } from "@/content/pages/print-samples";

import { cta } from "../../cta";
import { inkCalled } from "../../home/cup-demo-artwork";
import { useShownInk } from "../../home/page-ink";
import { Unbroken } from "../unbroken";
import { Proof } from "./proof";
import { type Answer, answered, inkAfter, START } from "./rounds";
import css from "./trial.module.css";

const { trial: TRIAL } = PRINT_SAMPLES;

/** Where a proof lies: its shadow, and the printed sheets that come out under it once it is approved. */
function Place({ approved, children }: { approved: boolean; children: ReactNode }) {
  return (
    <li className={css.place} data-approved={approved || undefined}>
      <Image
        src="/print/proof-shadow.webp"
        alt=""
        width={480}
        height={640}
        loading="eager"
        sizes="35vw"
        className={css.shadow}
      />
      <Image
        src="/print/proof-pile.webp"
        alt=""
        width={1160}
        height={244}
        loading="eager"
        sizes="35vw"
        className={css.pile}
      />
      {children}
    </li>
  );
}

/**
 * The customer's own part in an order, to be tried: of the free proofs one lies there printed and waits for its answer,
 * the other is still bare paper. Sent back, the first is printed again on that one; approved, the sheets of the whole
 * run come out under it. `children` head the words beside them.
 */
export function ProofTrial({ children }: { children: ReactNode }) {
  const [state, answer] = useReducer(answered, START);
  const { round, over, approved } = state;
  const ink = inkCalled(useShownInk());
  const words = approved ? TRIAL.approved : over ? TRIAL.over : TRIAL.rounds[round - 1];
  // The second click of a double one is not another answer.
  const on = (way: Answer) => (event: MouseEvent) => event.detail < 2 && answer(way);
  // One button each throughout, so that whoever pressed it from the keyboard still stands on it.
  const anew = { way: "restart", says: TRIAL.restart, look: "outline" } as const;
  const buttons = [
    approved ? anew : ({ way: "approve", says: TRIAL.approve, look: "solid" } as const),
    ...(approved
      ? []
      : [over ? anew : ({ way: "reprint", says: TRIAL.reprint, look: "outline" } as const)]),
  ];

  return (
    <>
      <div className="absolute inset-y-0 left-0 flex w-[calc(24.5*var(--u))] flex-col">
        {children}
        <div role="status" className="mt-auto [@media(scripting:none)]:hidden">
          <p className="heading-page text-chapter">{words?.title}</p>
          <p className="text-lead mt-2 text-pretty">
            <Unbroken text={words?.text ?? ""} />
          </p>
        </div>
        <div className="mt-[calc(1.6*var(--u))] flex gap-x-3 [@media(scripting:none)]:hidden">
          {buttons.map(({ way, says, look }, index) => (
            <button
              key={index}
              type="button"
              onClick={on(way)}
              className={cta({ size: "screen", look })}
            >
              {says}
            </button>
          ))}
        </div>
        <p className="text-note mt-[calc(1*var(--u))]">{TRIAL.picture}</p>
      </div>

      <ol className={css.stage}>
        <Place approved={approved && round === 1}>
          <Proof
            round={1}
            ink={ink}
            answer={approved && round === 1 ? "approved" : "reprint"}
            given={approved || round === 2}
          />
        </Place>
        <Place approved={approved && round === 2}>
          <Proof
            round={2}
            ink={inkAfter(ink)}
            again
            printed={round === 2}
            answer="approved"
            given={approved && round === 2}
          />
        </Place>
      </ol>
    </>
  );
}
