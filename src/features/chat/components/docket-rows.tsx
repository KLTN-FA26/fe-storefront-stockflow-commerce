import Link from "next/link";

import { DEAL_STATE_SAID, DEAL_STEP_LABEL } from "@/lib/domain/deal-steps";
import { cn } from "@/lib/cn";

import type { DocketRow } from "../docket-model";

const row = "text-note -mx-2 flex min-h-11 items-baseline gap-3 rounded-[var(--r-sm)] px-2 py-2.5";

/**
 * The papers of a deal the work has come to, each with the one thing to know of it and leading to its place in the
 * order; what is still to come is one line of names.
 */
export function DocketRows({ rows }: { rows: readonly DocketRow[] }) {
  const reached = rows.filter(({ state }) => state !== "next" && state !== "off");
  const coming = rows.filter(({ state }) => state === "next");
  return (
    <div>
      {reached.length > 0 ? (
        <ol aria-label="Hồ sơ của đơn">
          {reached.map(({ id, state, fact, href }) => {
            const now = state === "now";
            const body = (
              <>
                <span className="w-24 shrink-0 font-semibold">{DEAL_STEP_LABEL[id]}</span>
                <span className="min-w-0 flex-1 text-pretty tabular-nums">
                  {fact ?? (now ? "Đang ở bước này" : null)}
                </span>
                {fact || !now ? <span className="sr-only">, {DEAL_STATE_SAID[state]}</span> : null}
              </>
            );
            return (
              <li key={id} aria-current={now ? "step" : undefined}>
                {href ? (
                  <Link href={href} className={cn(row, "hover:bg-bg-subtle transition-colors")}>
                    {body}
                  </Link>
                ) : (
                  <span className={row}>{body}</span>
                )}
              </li>
            );
          })}
        </ol>
      ) : null}
      {coming.length > 0 ? (
        <p className="text-note text-ink-secondary py-2.5 text-pretty">
          Tiếp theo: {coming.map(({ id }) => DEAL_STEP_LABEL[id].toLowerCase()).join(", ")}
        </p>
      ) : null}
    </div>
  );
}
