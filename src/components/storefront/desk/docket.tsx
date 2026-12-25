import Link from "next/link";
import { Tabs } from "radix-ui";

import { DEAL_STATE_SAID, DEAL_STEPS, DEAL_STEP_LABEL } from "@/lib/domain/deal-steps";
import { cn } from "@/lib/cn";

import { StepMark } from "../step-mark";
import { deskColumn } from "./desk-page";
import css from "./docket.module.css";

import type { DealStepId, DealStepState } from "@/lib/domain/deal-steps";
import type { ReactNode, Ref } from "react";

export interface DocketSheet {
  id: DealStepId;
  state: DealStepState;
  /** The one thing to know of the paper: its number, how much is paid, where the goods are. */
  fact: ReactNode;
  /** Where the paper itself is, when it is not on this page. */
  href?: string | undefined;
}

function Face({ id, state, fact, factId }: Omit<DocketSheet, "href"> & { factId?: string }) {
  return (
    <span className="flex items-start justify-between gap-2 px-4 pt-3.5 pb-3">
      <span className="min-w-0">
        <span className="text-support block font-semibold">{DEAL_STEP_LABEL[id]}</span>
        <span id={factId}>
          <span className="text-note text-ink-secondary mt-0.5 block text-pretty tabular-nums">
            {fact}
          </span>
          <span className="sr-only">, {DEAL_STATE_SAID[state]}</span>
        </span>
      </span>
      {state === "done" || state === "now" ? <StepMark state={state} className="size-6" /> : null}
    </span>
  );
}

const factOf = (id: DealStepId) => `docket-${id}-fact`;

const pocket = cn(css.pocket, "bg-stock-kraft overflow-x-auto overflow-y-hidden");
const row = cn(deskColumn, "flex min-w-max items-end gap-1.5 pt-5 lg:min-w-0");
const sheet = "w-44 shrink-0 focus-visible:-outline-offset-4 lg:w-auto lg:flex-1";

/** The papers of an order as the heads of its sheets: each opens what the order holds of it (inside `Tabs.Root`). */
export function DocketTabs({
  sheets,
  ref,
}: {
  sheets: readonly DocketSheet[];
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} className={cn(pocket, "scroll-mt-[var(--header-h)]")}>
      <Tabs.List aria-label="Hồ sơ của đơn" className={row}>
        {sheets.map((one) => (
          <Tabs.Trigger
            key={one.id}
            value={one.id}
            data-step={one.state}
            aria-label={DEAL_STEP_LABEL[one.id]}
            aria-describedby={factOf(one.id)}
            className={cn(css.sheet, sheet, "cursor-pointer")}
          >
            <Face {...one} factId={factOf(one.id)} />
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </div>
  );
}

/** The same pocket on the page of one of its papers: the others lie elsewhere, or have not been written yet. */
export function DocketPapers({
  sheets,
  open,
}: {
  sheets: readonly DocketSheet[];
  open: DealStepId;
}) {
  return (
    <div className={pocket}>
      <ol aria-label="Hồ sơ của đơn" className={row}>
        {sheets.map(({ href, ...one }) => {
          const here = one.id === open;
          const look = {
            "data-step": one.state,
            ...(here ? { "data-open": "" } : {}),
            className: cn(css.sheet, "focus-visible:-outline-offset-4"),
          };
          return (
            <li key={one.id} aria-current={here ? "step" : undefined} className={sheet}>
              {href && !here ? (
                <Link href={href} {...look}>
                  <Face {...one} />
                </Link>
              ) : (
                <div {...look}>
                  <Face {...one} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The pocket of an order still to come, for one who has none: what each of its papers will be, only drawn on it so far. */
export function DocketAhead({ says }: { says: Readonly<Record<DealStepId, string>> }) {
  return (
    <ol
      aria-label="Hồ sơ của một đơn"
      className="bg-stock-kraft grid items-end gap-1.5 rounded-[var(--r-md)] px-4 pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 xl:px-6 xl:pt-6"
    >
      {DEAL_STEPS.map((id, index) => (
        <li key={id} data-step="next" className={cn(css.sheet, css.ahead)}>
          <span className="block px-4 pt-3.5 pb-5">
            <span className="text-support block font-semibold">
              {index + 1}. {DEAL_STEP_LABEL[id]}
            </span>
            <span className="text-note text-ink-secondary mt-1 block text-pretty">{says[id]}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
