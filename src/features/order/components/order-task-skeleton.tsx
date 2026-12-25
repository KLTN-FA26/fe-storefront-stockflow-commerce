import { DeskCover, deskColumn } from "@/components/storefront/desk/desk-page";
import { cn } from "@/lib/cn";

const bar = "bg-bg-subtle rounded-[var(--r-sm)]";

/** Where something is done with an order, while the order is read: the low cover, its goods in their windows, the slip. */
export function OrderTaskSkeleton({ label }: { label: string }) {
  return (
    <div data-full="" role="status" aria-label={label}>
      <DeskCover tone="moss">
        <div aria-hidden="true" className="lg:min-h-[9.5rem]">
          <span className={cn(bar, "mt-12 block h-14 w-full max-w-[30rem]")} />
          <span className={cn(bar, "mt-4 block h-6 w-72")} />
        </div>
      </DeskCover>
      <div
        aria-hidden="true"
        className={cn(
          deskColumn,
          "grid gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start",
        )}
      >
        <div>
          <span className={cn(bar, "block h-9 w-56")} />
          <div className="mt-8 grid gap-x-3 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((key) => (
              <span key={key} className={cn(bar, "h-56")} />
            ))}
          </div>
        </div>
        <span className={cn(bar, "h-64")} />
      </div>
    </div>
  );
}
