import { dayAfter, namedDayAfter } from "@/components/storefront/content/returns/days";
import { Leaf } from "@/components/storefront/content/returns/leaf";
import { daysUntil, vnDayOf } from "@/lib/format/date";

/** No more leaves than the calendar of the public page has: of a longer contract's days, the last week. */
const LEAVES = 7;
/** How much of a leaf the next one leaves in sight, in the leaves' own unit; a leaf is 23 wide. */
const STRIP = 4.9;

/**
 * The days that are left to send a claim, as leaves of the public page's calendar: today in front of them all, the last
 * day on top. The words beside it say the same, so it is for the eye only.
 */
export function ReturnDeadline({ last }: { last: string }) {
  const day = vnDayOf(new Date(last));
  const count = Math.min(Math.max(daysUntil(last), 0) + 1, LEAVES);
  const [weekday] = namedDayAfter(day, 0).split(", ");
  const [date, month] = dayAfter(day, 0).split("/");
  return (
    <div
      aria-hidden="true"
      className="absolute top-7 right-[var(--page-x)] hidden h-full [--u:0.42rem] lg:block"
      style={{ width: `calc(${23 + (count - 1) * STRIP} * var(--u))` }}
    >
      {Array.from({ length: count - 1 }, (_, index) => (
        <Leaf key={index} index={index} count={count}>
          <p className="text-support w-[calc(4.9*var(--u))] pt-2 text-center font-semibold tabular-nums">
            {dayAfter(day, index - count + 1).split("/")[0]}
          </p>
        </Leaf>
      ))}
      {/* Alone it is the second of two: a leaf finds its place between the first and the last of them. */}
      <Leaf index={Math.max(count - 1, 1)} count={Math.max(count, 2)}>
        <p className="heading-page pt-2 text-center tabular-nums">
          <span className="text-note block font-medium tracking-normal">Đến hết {weekday}</span>
          <span className="text-print-brick block text-[length:calc(12.5*var(--u))] leading-[1.05]">
            {date}
          </span>
          <span className="text-support block tracking-normal">tháng {Number(month)}</span>
        </p>
      </Leaf>
    </div>
  );
}
