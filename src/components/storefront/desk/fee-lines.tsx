import { FEES_HEADING } from "@/constants/quote-fees";

import type { ReactNode } from "react";

export interface FeeLine {
  key: string;
  name: string;
  /** What it is charged for: the goods, their code, how the sum was made. */
  about?: readonly (string | null | undefined)[];
  amount: ReactNode;
  tax?: ReactNode;
}

/** The fees beside the goods, by the names a quote and its order both give them; nothing where there is none. */
export function FeeLines({ fees }: { fees: readonly FeeLine[] }) {
  if (fees.length === 0) return null;
  return (
    <section>
      <h3 className="text-support font-semibold">{FEES_HEADING}</h3>
      <ul className="text-note border-border-default divide-border-default mt-3 divide-y border-y">
        {fees.map(({ key, name, about = [], amount, tax }) => (
          <li key={key} className="flex items-start justify-between gap-8 py-4">
            <div className="min-w-0">
              <p className="text-support">{name}</p>
              {about.map((line, index) =>
                line ? (
                  <p key={index} className="text-ink-secondary break-words tabular-nums">
                    {line}
                  </p>
                ) : null,
              )}
            </div>
            <div className="shrink-0 text-right tabular-nums">
              {amount ? <p className="text-support font-semibold">{amount}</p> : null}
              {tax ? <p className="text-ink-secondary">{tax}</p> : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
