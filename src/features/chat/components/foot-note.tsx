import type { ReactNode } from "react";

/** Where nothing can be written: one calm sentence, what follows from it, and the way on. */
export function FootNote({
  said,
  more,
  error,
  children,
}: {
  said: string;
  more?: string | undefined;
  error?: string | null;
  children?: ReactNode;
}) {
  return (
    <div
      role="status"
      className="border-border-default flex flex-wrap items-center gap-x-8 gap-y-3 border-t pt-5 pb-1"
    >
      <div className="min-w-0 flex-[1_1_20rem]">
        <p className="text-support font-semibold">{said}</p>
        {more ? <p className="text-note text-ink-secondary mt-0.5 text-pretty">{more}</p> : null}
        {error ? (
          <p role="alert" className="text-note text-danger-ink mt-1">
            {error}
          </p>
        ) : null}
      </div>
      {children}
    </div>
  );
}
