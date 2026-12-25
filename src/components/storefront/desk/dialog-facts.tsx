import type { ReactNode } from "react";

export interface DialogFact {
  name: string;
  value: ReactNode;
}

/** What one is about to agree to, line by line over the buttons of a dialog; a null line is left out. */
export function DialogFacts({ facts }: { facts: readonly (DialogFact | null)[] }) {
  return (
    <dl className="border-border-default divide-border-default divide-y border-y">
      {facts
        .filter((fact) => fact !== null)
        .map(({ name, value }) => (
          <div key={name} className="grid grid-cols-[9.5rem_minmax(0,1fr)] gap-x-4 py-3">
            <dt className="text-note text-ink-secondary pt-0.5">{name}</dt>
            <dd className="font-semibold text-pretty tabular-nums">{value}</dd>
          </div>
        ))}
    </dl>
  );
}
