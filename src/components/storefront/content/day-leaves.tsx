import { cn } from "@/lib/cn";

/** A torn edge: small teeth of uneven depth, the same on every render. */
const TORN = `polygon(${Array.from({ length: 41 }, (_, index) => {
  const depth = 0.35 + 0.35 * Math.sin(index * 2.4) + 0.3 * Math.sin(index * 5.3 + 1);
  return `${(index * 2.5).toFixed(1)}% ${Math.max(0, depth).toFixed(2)}%`;
}).join(", ")}, 100% 100%, 0 100%)`;

/**
 * The days a customer has, as leaves torn off a calendar: every day before the last shows its number at the edge, the
 * last one lies on top and is the answer. They are dealt in their order, the answer last. Drawn for the eye; `label` and the number on the last leaf are read out.
 */
export function DayLeaves({ days, label }: { days: number; label: string }) {
  return (
    <div className="relative h-[29rem]">
      {Array.from({ length: days }, (_, index) => {
        const day = index + 1;
        const last = day === days;
        const place = `calc((100% - 22rem) * ${index / (days - 1)})`;
        return (
          <div
            key={day}
            aria-hidden={!last}
            className="m-deal group/leaf absolute top-3 w-[22rem] origin-bottom [filter:drop-shadow(var(--sh-leaf))]"
            style={{
              left: place,
              rotate: `${((index - days + 1) * 0.9).toFixed(1)}deg`,
              ["--i" as string]: index,
              ["--from-y" as string]: "-34rem",
              ["--from-turn" as string]: "5deg",
            }}
          >
            <div
              className={cn(
                "m-answer text-stock-ink relative h-[27.5rem] origin-bottom-left px-5 pt-6",
                last
                  ? "bg-stock-white group-hover/leaf:-translate-y-1.5 group-hover/leaf:rotate-[0.8deg]"
                  : "bg-stock-paper group-hover/leaf:-translate-y-3",
              )}
              style={{ clipPath: TORN }}
            >
              {last ? (
                <p className="flex h-full flex-col items-center text-center">
                  <span className="heading-serif text-print-brick text-[23rem] leading-[20.5rem] tabular-nums">
                    {day}
                  </span>
                  <span className="heading-serif mt-1 text-[2.25rem] leading-[2.75rem]">
                    {label}
                  </span>
                </p>
              ) : (
                <p className="border-stock-ink/20 absolute inset-y-0 left-0 w-[5.25rem] border-r pt-6 text-center">
                  <span className="heading-serif block text-[2.75rem] leading-[3rem]">{day}</span>
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
