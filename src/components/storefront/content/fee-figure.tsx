import { CANCELLATION_FEE } from "@/content/pages/cancellation";

/** One of the two bars of a case, `from` and `to` in hundredths of the drawing. */
const across = (from: number, to: number) => ({ marginLeft: `${from}%`, width: `${to - from}%` });

/**
 * The fee laid over what was paid. Where more was paid than the fee, what sticks out on the right comes back; where
 * less was paid, what sticks out is still owed.
 */
export function FeeFigure() {
  const { note, paid, fee, cases } = CANCELLATION_FEE;
  return (
    <figure>
      <ul className="space-y-12">
        {cases.map((one) => {
          const back = one.paid > one.fee;
          const [less, more] = back ? [one.fee, one.paid] : [one.paid, one.fee];
          return (
            <li key={one.title}>
              <p className="text-support text-ink-secondary mb-3">{one.title}</p>
              <div className="relative">
                <p
                  className="bg-stock-paper text-stock-ink text-sub flex h-14 items-center px-5 font-semibold whitespace-nowrap"
                  style={across(0, one.paid)}
                >
                  {paid}
                </p>
                <div className="relative mt-1.5 flex h-14">
                  <p
                    className="border-ink-primary text-sub flex shrink-0 items-center border-2 bg-[repeating-linear-gradient(135deg,var(--border-default)_0_2px,transparent_2px_9px)] px-5 font-semibold whitespace-nowrap"
                    style={{ width: `${one.fee}%` }}
                  >
                    {fee}
                  </p>
                  {back ? (
                    <p
                      className="bg-accent text-stock-ink text-section flex items-center px-5 font-semibold"
                      style={{ width: `${more - less}%` }}
                    >
                      {one.rest}
                    </p>
                  ) : (
                    <p className="text-accent text-sub flex items-center pl-5 font-semibold">
                      {one.rest}
                    </p>
                  )}
                </div>
                {back ? null : (
                  <span
                    aria-hidden="true"
                    className="border-accent absolute top-0 h-14 border-2 border-dashed"
                    style={{ left: `${less}%`, width: `${more - less}%` }}
                  />
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <figcaption className="text-note text-ink-secondary mt-6">{note}</figcaption>
    </figure>
  );
}
