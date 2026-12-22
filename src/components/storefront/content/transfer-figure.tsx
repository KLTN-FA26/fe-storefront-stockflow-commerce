import { TRANSFER } from "@/content/pages/payment";

import { Sheet } from "./sheet";

/**
 * One transfer: the slip, with the two parts of its content where the bank asks for them, and what becomes of the money
 * when they match and when they do not.
 */
export function TransferFigure() {
  const { title, account, accountFrom, content, parts, results } = TRANSFER;
  return (
    <div className="grid grid-cols-9 items-center gap-x-6">
      <Sheet title={title} className="col-span-6">
        <dl>
          <div className="border-border-default grid grid-cols-[9rem_1fr] gap-x-5 border-b py-4">
            <dt className="text-note text-ink-secondary">{account}</dt>
            <dd className="text-support text-pretty">{accountFrom}</dd>
          </div>
          <div className="pt-4">
            <dt className="text-note text-ink-secondary">{content}</dt>
            <dd className="mt-2 grid grid-cols-[1.6fr_1fr] gap-x-3">
              {parts.map((part) => (
                <span
                  key={part}
                  className="heading-page border-accent text-accent text-section border-2 px-5 py-4 whitespace-nowrap"
                >
                  {part}
                </span>
              ))}
            </dd>
          </div>
        </dl>
      </Sheet>
      <dl className="col-span-3 space-y-8 pl-4">
        {results.map(({ when, then }) => (
          <div key={when}>
            <dt className="text-support text-ink-secondary">{when}</dt>
            <dd className="text-sub font-semibold text-pretty">{then}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
