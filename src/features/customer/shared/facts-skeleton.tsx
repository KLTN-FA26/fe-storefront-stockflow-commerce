import { cn } from "@/lib/cn";

const bar = "bg-bg-muted block rounded-[var(--r-sm)]";

/** Facts, each under its name, while they are read. */
export function FactsSkeleton({
  label,
  lines,
  heading = false,
}: {
  label: string;
  lines: number;
  /** The heading over them waits too: whether there is anything to head is not known yet. */
  heading?: boolean;
}) {
  return (
    <div role="status" aria-label={label}>
      <span aria-hidden="true" className="block animate-pulse space-y-4 motion-reduce:animate-none">
        {heading ? <span className={cn(bar, "mt-2 mb-6 h-7 w-44")} /> : null}
        {Array.from({ length: lines }, (_, line) => (
          <span key={line} className="block space-y-2">
            <span className={cn(bar, "h-4 w-32")} />
            <span className={cn(bar, "h-6 w-64 max-w-full")} />
          </span>
        ))}
      </span>
    </div>
  );
}
