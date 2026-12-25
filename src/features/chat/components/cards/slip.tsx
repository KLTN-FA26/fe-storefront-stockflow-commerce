import Link from "next/link";
import { useId } from "react";

import { formatMoney } from "@/lib/format/money";
import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";

import { GoodsWindows } from "../goods-windows";
import { TurnTag } from "../turn-tag";

import type { Good } from "../../goods";
import type { StatusMeta } from "../../labels";
import type { ReactNode } from "react";

interface SlipProps {
  /** What kind of paper it is. */
  kind: string;
  /** Its number, or whatever one looks it up by, in small print. */
  number?: ReactNode;
  state?: StatusMeta | null | undefined;
  /** It waits for the customer: its state is the label the list has for that. */
  yours?: boolean;
  /** What it is about, by name. */
  title?: ReactNode;
  /** One line under the name: how many and for how much, which installment it is. */
  about?: ReactNode;
  goods?: readonly Good[] | undefined;
  /** How many of them a paper of this kind is tall enough for. */
  windows?: number;
  /** The goods stand small beside the head: the paper needs its width for something else, the code of a transfer. */
  small?: boolean;
  children?: ReactNode;
  /** One solid button at most, then outlined ones, then links. */
  actions?: ReactNode;
  className?: string;
}

function State({ state, yours }: { state: StatusMeta; yours: boolean }) {
  if (yours && state.tone !== "danger")
    return <TurnTag className="shrink-0">{state.label}</TurnTag>;
  return (
    <p
      className={cn(
        "max-w-[60%] shrink-0 text-right font-semibold text-balance",
        state.tone === "danger" && "text-danger-ink",
        state.tone === "muted" && "text-ink-secondary",
      )}
    >
      {state.label}
    </p>
  );
}

/**
 * A paper as it lies in the talk: a white sheet, its goods in their windows at the side, what it is and where it stands
 * at the head, the two or three facts that matter, and what the customer may do with it. It is known by its kind, its
 * number and its goods.
 */
export function Slip({
  kind,
  number,
  state,
  yours = false,
  title,
  about,
  goods,
  windows = 2,
  small = false,
  children,
  actions,
  className,
}: SlipProps) {
  const id = useId();
  const beside = goods && !small;
  return (
    <section
      data-sheet=""
      aria-labelledby={title ? `${id}-kind ${id}-title` : `${id}-kind`}
      className={cn(
        "bg-bg-surface text-ink-primary text-note @container overflow-hidden rounded-[var(--r-md)] text-left shadow-[var(--sh-leaf)]",
        className,
      )}
    >
      <div
        className={cn(
          "grid gap-x-6 gap-y-4 p-3",
          beside && "@[30rem]:grid-cols-[10.5rem_minmax(0,1fr)]",
        )}
      >
        {beside ? (
          <GoodsWindows
            goods={goods}
            most={windows}
            sizes="(min-width: 40rem) 168px, 100vw"
            className="h-36 @[30rem]:h-full @[30rem]:max-h-104 @[30rem]:min-h-44 @[30rem]:flex-col"
          />
        ) : null}
        <div
          className={cn(
            "flex min-w-0 flex-col gap-4 px-2 pb-2",
            beside ? "@[30rem]:pt-1.5 @[30rem]:pr-3 @[30rem]:pl-0" : "px-3 pt-1.5",
          )}
        >
          <div className="flex items-center gap-4">
            {goods && small ? (
              <GoodsWindows goods={goods} most={1} sizes="72px" className="size-18 shrink-0" />
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-x-5">
                {/* A number stays whole: where it does not fit beside the kind it goes under it. */}
                <h2 id={`${id}-kind`} className="min-w-0 tabular-nums">
                  <span className="font-semibold">{kind}</span>{" "}
                  {number ? (
                    <span className="text-ink-secondary inline-block">{number}</span>
                  ) : null}
                </h2>
                {state ? <State state={state} yours={yours} /> : null}
              </div>
              {title ? (
                <p
                  id={`${id}-title`}
                  className="text-sub mt-1 leading-snug font-semibold text-pretty"
                >
                  {title}
                </p>
              ) : null}
              {about ? <p className="mt-1 text-pretty tabular-nums">{about}</p> : null}
            </div>
          </div>
          {children}
          {actions ? (
            <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2">{actions}</div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** The quiet way to where the paper lives: its place in the order, its own page. */
export function SlipLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild variant="link">
      <Link href={href}>{children}</Link>
    </Button>
  );
}

/** What the last try came to, said on the paper itself. */
export function SlipError({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="text-danger-ink">
      {children}
    </p>
  ) : null;
}

/** An amount as the one figure that matters on a paper. */
export const Amount = ({ children }: { children: ReactNode }) => (
  <span className="text-sub leading-tight">{children}</span>
);

/** Money of a card payload, in the payload's currency (VND unless it says otherwise). */
export const cardMoney = (amount: number, currency?: string | null) =>
  formatMoney(amount, currency === "USD" || currency === "CNY" ? currency : "VND");

export const orderPlace = (orderHref: string, tab: string) => `${orderHref}?tab=${tab}`;
