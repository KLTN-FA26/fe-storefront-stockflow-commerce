import { cn } from "@/lib/cn";

/** A torn edge: small teeth of uneven depth, the same on every render. */
const TORN = `polygon(${Array.from({ length: 41 }, (_, index) => {
  const depth = 0.35 + 0.35 * Math.sin(index * 2.4) + 0.3 * Math.sin(index * 5.3 + 1);
  return `${(index * 2.5).toFixed(1)}% ${Math.max(0, depth).toFixed(2)}%`;
}).join(", ")}, 100% 100%, 0 100%)`;

/**
 * The days a customer has, as leaves torn off a calendar: every day before the last shows its number at the edge, the
 * last one lies on top and is the answer. As the page opens they are let go one day after another and lie flat; pointed
 * at, a leaf is lifted on its binding. Drawn for the eye; `label` and the number on the last leaf are read out.
 */
export function DayLeaves({ days, label }: { days: number; label: string }) {
  return (
    <div className="relative h-[calc(29*var(--u))]">
      {Array.from({ length: days }, (_, index) => {
        const day = index + 1;
        const last = day === days;
        const place = `calc((100% - 22 * var(--u)) * ${index / (days - 1)})`;
        return (
          <div
            key={day}
            aria-hidden={!last}
            className="group/leaf absolute top-3 w-[calc(22*var(--u))] origin-bottom perspective-[calc(70*var(--u))] perspective-origin-top"
            style={{
              left: place,
              rotate: `${((index - days + 1) * 0.9).toFixed(1)}deg`,
              ["--m-wait" as string]: `${150 + index * 110}ms`,
              ["--m-lift" as string]: `${last ? 30 : 20}deg`,
            }}
          >
            <div className="m-leaf origin-top [filter:drop-shadow(var(--sh-leaf))] transition-transform duration-500 ease-out group-hover/leaf:[transform:rotateX(9deg)]">
              <div
                className={cn(
                  "text-stock-ink relative h-[calc(27.5*var(--u))] px-5 pt-[calc(1.5*var(--u))]",
                  last ? "bg-stock-white" : "bg-stock-paper",
                )}
                style={{ clipPath: TORN }}
              >
                {last ? (
                  <p className="flex h-full flex-col items-center text-center">
                    <span className="heading-page text-print-brick text-[length:calc(18.86*var(--u))] leading-[calc(16.81*var(--u))] tabular-nums">
                      {day}
                    </span>
                    <span className="heading-page mt-1 text-[length:calc(1.84*var(--u))] leading-[calc(2.25*var(--u))]">
                      {label}
                    </span>
                  </p>
                ) : (
                  <p className="border-stock-ink/20 absolute inset-y-0 left-0 w-[calc(5.25*var(--u))] border-r pt-[calc(1.5*var(--u))] text-center">
                    <span className="heading-page block text-[length:calc(2.25*var(--u))] leading-[calc(2.46*var(--u))]">
                      {day}
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
