import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { STORE_ROUTES } from "@/constants/routes";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format/date";
import { sampleOrderNumber } from "@/lib/print-samples";

import { roundGoods, windowsOf, type SampleEntry } from "../samples";
import { SampleWindow } from "./sample-window";

import type { CSSProperties } from "react";

/**
 * A sample that waits for the customer: its photographs large, each in a window of its own, and the way to the room
 * where it is judged. The one that waits first carries the page's solid button.
 */
export function WaitingSample({
  entry: { sample, round },
  first,
  alone,
}: {
  entry: SampleEntry;
  first: boolean;
  alone: boolean;
}) {
  const goods = roundGoods(round);
  const orderNumber = sampleOrderNumber(sample);
  const windows = windowsOf(round, alone ? 2 : 1);
  return (
    <article
      aria-label={goods}
      className={cn(
        "group relative flex h-full flex-col gap-5",
        alone && "lg:grid lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-center lg:gap-x-12",
      )}
    >
      <div className="flex h-72 gap-3 lg:h-[clamp(17rem,calc(100svh-33.5rem),24rem)]">
        {windows.map(({ key, said, media }) => (
          <SampleWindow
            key={key}
            roundId={round.id}
            said={said}
            media={media}
            sizes="(min-width: 64rem) 34vw, 100vw"
            className="h-full min-w-0 flex-1 rounded-[var(--r-md)]"
          />
        ))}
      </div>
      <div className={cn(!alone && "flex flex-wrap items-end justify-between gap-x-6 gap-y-4")}>
        <div className="min-w-0">
          <h2 className={cn("font-semibold text-pretty", alone ? "text-section" : "text-sub")}>
            {goods}
          </h2>
          <p className="text-note text-ink-secondary mt-1 tabular-nums">
            {L.roundTitle(round.roundNo)}
            {round.openedAt ? ` · ngày ${formatDate(round.openedAt)}` : null}
          </p>
          {orderNumber ? (
            <p className="text-note text-ink-secondary tabular-nums">Đơn {orderNumber}</p>
          ) : null}
        </div>
        <Link
          href={STORE_ROUTES.printSamples.round(round.id)}
          aria-label={`Xem và duyệt ${goods}`}
          className={cn(
            cta({ size: alone ? "screen" : "row", look: first ? "solid" : "outline" }),
            "after:absolute after:inset-0",
            alone && "mt-6",
          )}
        >
          Xem và duyệt
        </Link>
      </div>
    </article>
  );
}

/**
 * Samples side by side share the row by what they show, so that all windows of the row are of one width: each is as wide
 * as its windows (17rem at the least), the gaps between them (0.75rem) and the room to the line before it (2.5rem).
 */
export const shareOfRow = (entry: SampleEntry): CSSProperties => {
  const windows = windowsOf(entry.round, 1).length;
  return {
    "--share": `${windows} 1 ${windows * 17 + (windows - 1) * 0.75 + 2.5}rem`,
  } as CSSProperties;
};
