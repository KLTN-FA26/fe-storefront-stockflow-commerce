import { cn } from "@/lib/cn";

/** The clerk's mark on a step of an order: ticked once settled, a dot where it stands. A step still to come has none. */
export function StepMark({ state, className }: { state: "done" | "now"; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={cn("text-accent shrink-0", state === "done" && "-rotate-6", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
    >
      <circle cx="12" cy="12" r="10" />
      {state === "done" ? (
        <path d="m7.5 12.5 3 3 6-6.5" strokeWidth="2.25" strokeLinecap="round" />
      ) : (
        <circle cx="12" cy="12" r="5" fill="currentColor" stroke="none" />
      )}
    </svg>
  );
}
