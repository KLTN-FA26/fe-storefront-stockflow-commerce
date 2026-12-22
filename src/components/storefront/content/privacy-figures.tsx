import { OUTSIDE_SERVICES, VERIFICATION } from "@/content/pages/privacy";

import { Sheet } from "./sheet";

/** What leaves the company, as post: one line out to each service, and on it what it carries. */
export function OutsideServices() {
  const { from, items } = OUTSIDE_SERVICES;
  return (
    <div className="grid grid-cols-9 gap-x-6">
      <div className="col-span-2 flex items-center">
        <p className="heading-page bg-stock-paper text-stock-ink text-section flex h-24 flex-1 items-center px-5">
          {from}
        </p>
        <span aria-hidden="true" className="bg-ink-primary h-0.5 w-6 shrink-0" />
      </div>
      <ul className="border-ink-primary relative col-span-7 -ml-6">
        {items.map(({ name, data }) => (
          <li
            key={name}
            className="group relative grid grid-cols-[15rem_1fr] items-center gap-x-6 py-4 pl-16"
          >
            {/* The trunk runs from the first line out to the last. */}
            <span
              aria-hidden="true"
              className="bg-ink-primary absolute inset-y-0 left-0 w-0.5 group-first:top-1/2 group-last:bottom-1/2"
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 48 12"
              className="absolute top-1/2 left-0 h-3 w-12 -translate-y-1/2"
            >
              <path
                d="M0 6H46M40 1L46 6L40 11"
                fill="none"
                stroke="var(--ink-primary)"
                strokeWidth="2"
              />
            </svg>
            <p className="text-sub font-semibold text-pretty">{name}</p>
            <p className="text-read text-pretty">{data}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The page anyone with the QR code sees; what it keeps back is struck out beside it. */
export function VerificationFigure() {
  const { title, shown, hiddenLabel, hidden } = VERIFICATION;
  return (
    <div className="grid grid-cols-9 items-center gap-x-6">
      <Sheet title={title} className="col-span-5">
        <ul className="divide-border-default divide-y">
          {shown.map((field, index) => (
            <li key={field} className="grid grid-cols-[1fr_1fr] items-center gap-x-5 py-3">
              <span className="text-support font-medium">{field}</span>
              <span
                aria-hidden="true"
                className="bg-border-default h-2.5"
                style={{ width: `${[55, 90, 40, 72, 100][index] ?? 70}%` }}
              />
            </li>
          ))}
        </ul>
      </Sheet>
      <div className="col-span-4 pl-8">
        <p className="text-support text-ink-secondary">{hiddenLabel}</p>
        <ul className="mt-3 space-y-3">
          {hidden.map((field) => (
            <li key={field} className="grid grid-cols-[auto_1fr] items-center gap-x-4">
              <span className="heading-page text-section">{field}</span>
              <span aria-hidden="true" className="bg-stock-ink dark:bg-stock-paper h-7" />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
