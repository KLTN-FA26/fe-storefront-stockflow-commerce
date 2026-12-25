"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { OrderTimeline } from "@/components/storefront/order-timeline";
import { cn } from "@/lib/cn";

import type { ComponentProps } from "react";

/** What happened to a quote or an order, oldest first: folded until asked for. */
export function HistoryFold({
  title,
  items,
  open = false,
}: {
  title: string;
  items: ComponentProps<typeof OrderTimeline>["items"];
  open?: boolean;
}) {
  const [unfolded, setUnfolded] = useState(open);
  const id = useId();
  if (items.length === 0) return null;
  return (
    <section aria-labelledby={`${id}-heading`} className="desk-block">
      <h2 id={`${id}-heading`}>
        <button
          type="button"
          aria-expanded={unfolded}
          aria-controls={`${id}-list`}
          onClick={() => setUnfolded(!unfolded)}
          className="text-support flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 text-left font-semibold"
        >
          {title}
          <ChevronDown
            aria-hidden="true"
            className={cn("size-5 transition-transform", unfolded && "rotate-180")}
          />
        </button>
      </h2>
      <div id={`${id}-list`} hidden={!unfolded} className="pt-3">
        <OrderTimeline items={items} />
      </div>
    </section>
  );
}
