import { StepMark } from "@/components/storefront/step-mark";
import { cn } from "@/lib/cn";

import { PROJECT_STAGES } from "../project-rules";

import type { ProjectStanding, StandingKind } from "./project-standing";

/** The step each standing belongs to. */
const AT: Partial<Record<StandingKind, number>> = {
  empty: 0,
  drafts: 0,
  returned: 0,
  review: 1,
  ready: 2,
};

/** An open request tells its own, finer steps on its slip: the project's three are not repeated above it. */
export const showsPath = ({ kind, request }: ProjectStanding) =>
  AT[kind] !== undefined && request?.status !== "OPEN";

/** The way of a project to its quote, "Thiết kế, Duyệt, Báo giá": filled to the step it stands at, in the cover's ink. */
export function ProjectPath({ kind }: { kind: StandingKind }) {
  const at = AT[kind];
  if (at === undefined) return null;
  return (
    <ol aria-label="Các bước của dự án" className="grid max-w-md grid-cols-3 gap-1.5">
      {PROJECT_STAGES.map(({ id, label }, index) => (
        <li key={id} aria-current={index === at ? "step" : undefined}>
          <span
            aria-hidden="true"
            className={cn(
              "block h-1.5 rounded-full",
              index > at ? "bg-ink-primary/25" : "bg-ink-primary",
            )}
          />
          <span
            className={cn(
              "text-note mt-2 flex items-center gap-1.5",
              index > at ? "text-ink-secondary" : "font-semibold",
            )}
          >
            {index > at ? null : (
              <StepMark
                state={index === at ? "now" : "done"}
                className="text-ink-primary size-[1.125rem]"
              />
            )}
            <span>
              <span className="sr-only">
                Bước {index + 1}
                {index < at ? " (đã xong)" : ""}:{" "}
              </span>
              {label}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
