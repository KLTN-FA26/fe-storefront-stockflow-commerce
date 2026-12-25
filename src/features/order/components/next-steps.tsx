import type { ReactNode } from "react";

export interface NextStep {
  title: string;
  text: string;
}

/** What becomes of a request once it is sent, said before it is: who does what, in the order it comes. */
export function NextSteps({
  steps,
  children,
}: {
  steps: readonly NextStep[];
  /** What it does not lead to, and where to turn for that. */
  children?: ReactNode;
}) {
  return (
    <section aria-labelledby="next-steps-heading" className="border-border-default border-t pt-8">
      <h2 id="next-steps-heading" className="text-sub font-semibold">
        Sau khi gửi
      </h2>
      <ol className="mt-4 grid gap-x-8 gap-y-6 sm:grid-cols-3">
        {steps.map(({ title, text }) => (
          <li key={title}>
            <h3 className="text-support font-semibold">{title}</h3>
            <p className="text-note text-ink-secondary mt-1 text-pretty">{text}</p>
          </li>
        ))}
      </ol>
      {children ? <p className="text-note text-ink-secondary mt-6">{children}</p> : null}
    </section>
  );
}
