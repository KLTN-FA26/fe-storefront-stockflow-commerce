import { Button } from "@/components/ui/button";

/** One way to settle what a paper asks: its name, what follows from it, and the sentence that says so. */
export interface Way {
  label: string;
  note?: string;
  words: string;
}

/**
 * The ways to settle a paper that has no form (GT-43): each writes its sentence into the message box, where the customer
 * may still change it and sends it by hand. Where nothing can be written they are only told.
 */
export function Ways({
  label,
  ways,
  onWrite,
}: {
  label: string;
  ways: readonly Way[];
  onWrite?: ((words: string) => void) | undefined;
}) {
  if (ways.length === 0) return null;
  const noted = ways.some(({ note }) => note);
  return (
    <div>
      <ul
        aria-label={label}
        className={
          noted
            ? "grid gap-x-6 gap-y-4 @[34rem]:auto-cols-fr @[34rem]:grid-flow-col"
            : "flex flex-wrap gap-2"
        }
      >
        {ways.map((way) => (
          <li key={way.label} className="text-pretty">
            {onWrite ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => onWrite(way.words)}
                className="h-auto max-w-full py-2 text-left whitespace-normal"
              >
                {way.label}
              </Button>
            ) : (
              <span className="font-semibold">{way.label}</span>
            )}
            {way.note ? <p className="text-ink-secondary mt-1.5 max-w-[40em]">{way.note}</p> : null}
          </li>
        ))}
      </ul>
      {onWrite ? (
        <p className="text-ink-secondary mt-3">Bấm một cách để viết sẵn câu trả lời.</p>
      ) : null}
    </div>
  );
}
