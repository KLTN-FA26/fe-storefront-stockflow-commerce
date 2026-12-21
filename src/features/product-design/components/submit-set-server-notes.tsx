import { ShieldCheck, TriangleAlert } from "lucide-react";

import type { ServerCheck } from "./submit-set-server";

/**
 * What the server's checks said of a design that passed (step 1 of "Gửi duyệt"): colours, plates
 * and whether the coordinator must look, then each "Cần soát" finding. They do not stop the round.
 */
export function ServerNotes({ server }: { server: ServerCheck }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-ink-tertiary text-xs font-semibold">Máy chủ kiểm tra</h3>
      <p className="text-ink-secondary flex items-start gap-2 text-sm">
        <ShieldCheck aria-hidden className="text-positive mt-0.5 size-4 shrink-0" />
        {server.summary}
      </p>
      {server.review.length > 0 ? (
        <ul aria-label="Mục Điều phối cần soát" className="flex flex-col gap-1">
          {server.review.map((issue, i) => (
            <li
              key={`${issue.ruleId}-${issue.elementId ?? i}`}
              className="text-ink-secondary flex items-start gap-2 text-sm"
            >
              <TriangleAlert aria-hidden className="text-warning mt-0.5 size-4 shrink-0" />
              {issue.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
