import { cn } from "@/lib/cn";

/** Bars where the text of a data section will stand, while it is being read. */
export function DataLoading({ lines = 3, label }: { lines?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="max-w-[36rem] space-y-3 py-1">
      {Array.from({ length: lines }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={cn(
            "bg-bg-muted block h-4 animate-pulse rounded-[var(--r-sm)]",
            index % 2 === 0 ? "w-full" : "w-3/5",
          )}
        />
      ))}
    </div>
  );
}

/** A data section that could not be read says so in a line, and offers the one thing that can help. */
export function DataUnavailable({
  children,
  onRetry,
  className,
}: {
  children: string;
  onRetry?: (() => void) | undefined;
  className?: string | undefined;
}) {
  return (
    <p role="status" className={cn("text-read text-ink-secondary", className)}>
      {children}
      {onRetry ? (
        <>
          {" "}
          <button
            type="button"
            onClick={onRetry}
            className="text-accent focus-visible:ring-accent cursor-pointer rounded-[var(--r-sm)] underline decoration-1 underline-offset-[0.2em] hover:decoration-2 focus-visible:ring-2 focus-visible:outline-none"
          >
            Tải lại
          </button>
        </>
      ) : null}
    </p>
  );
}
