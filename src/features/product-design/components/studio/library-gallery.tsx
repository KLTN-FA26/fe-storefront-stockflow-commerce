"use client";

import { useState, type ReactNode } from "react";

import { Alert, Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import { RetryButton } from "../design-list-states";
import type { LibraryChoice, LibraryOffer } from "./use-library-offer";

/** How the tiles of a gallery stand: square drawings three to a row, texts wider than tall two to a row. */
const LAYOUTS = {
  drawing: { grid: "grid grid-cols-3 gap-2", tile: "aspect-square", short: 3 },
  text: { grid: "grid grid-cols-2 gap-2", tile: "aspect-4/3", short: 4 },
} as const;

type Item = { id: string; name: string };
type Props<T extends Item> = Pick<LibraryOffer<T>, "groups"> & {
  layout: keyof typeof LAYOUTS;
  status: "pending" | "error" | "success";
  retrying: boolean;
  retry(): void;
  /** Lines under the groups: how many items are left out, and why. */
  notes: readonly string[];
  onPick: (choice: LibraryChoice<T>) => void;
  /** The item in use, where one at a time is (a background). */
  isChosen?: ((item: T) => boolean) | undefined;
  /** An item that cannot be picked yet (its fonts are on their way). */
  isBusy?: ((item: T) => boolean) | undefined;
  disabled?: boolean;
  /** The heading level of a group's name. */
  heading?: "h3" | "h4";
  thumb: (choice: LibraryChoice<T>) => ReactNode;
};

/**
 * A part of the design library in a tool panel, by group: each item drawn in the colours it would take, the first few
 * of a group until "Xem tất cả". Items the design cannot take are left out, and `notes` say how many and why.
 */
export function LibraryGallery<T extends Item>({
  groups,
  layout,
  status,
  retrying,
  retry,
  notes,
  onPick,
  isChosen,
  isBusy,
  disabled = false,
  heading: Heading = "h3",
  thumb,
}: Props<T>) {
  const { grid, tile, short } = LAYOUTS[layout];
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const toggle = (id: string) =>
    setOpen((before) => {
      const next = new Set(before);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  if (status === "error") {
    return (
      <div role="alert" className="flex flex-col items-start gap-2">
        <Alert tone="danger">Chưa tải được kho mẫu.</Alert>
        <RetryButton onRetry={retry} retrying={retrying} />
      </div>
    );
  }
  if (status === "pending") {
    return (
      <div role="status" aria-label="Đang tải kho mẫu" className={grid}>
        {Array.from({ length: short }, (_, i) => (
          <Skeleton key={i} className={cn("rounded-[var(--r-md)]", tile)} />
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {groups.map(({ group, items }) => {
        const all = open.has(group.id);
        return (
          <section key={group.id} aria-label={group.name} className="flex flex-col gap-1">
            <div className="flex min-h-11 items-center justify-between gap-2">
              <Heading className="text-ink-primary text-sm font-semibold">{group.name}</Heading>
              {items.length > short ? (
                <Button
                  type="button"
                  variant="link"
                  aria-expanded={all}
                  aria-label={`${all ? "Thu gọn" : "Xem tất cả"} ${group.name}`}
                  onClick={() => toggle(group.id)}
                  className="min-h-11 shrink-0 px-0"
                >
                  {all ? "Thu gọn" : "Xem tất cả"}
                </Button>
              ) : null}
            </div>
            <div className={grid}>
              {(all ? items : items.slice(0, short)).map((choice) => {
                const { item } = choice;
                const chosen = isChosen?.(item) ?? false;
                const busy = isBusy?.(item) ?? false;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.name}
                    title={item.name}
                    {...(isChosen ? { "aria-pressed": chosen } : {})}
                    aria-busy={busy || undefined}
                    disabled={disabled || busy}
                    onClick={() => onPick(choice)}
                    className={cn(
                      "hover:border-border-strong focus-visible:ring-accent min-h-11 overflow-hidden rounded-[var(--r-md)] border outline-none focus-visible:ring-2 disabled:cursor-default disabled:opacity-50",
                      tile,
                      chosen ? "border-accent ring-accent ring-1" : "border-border-default",
                    )}
                  >
                    {busy ? <Skeleton className="size-full" /> : thumb(choice)}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
      {notes.map((note) => (
        <p key={note} className="text-ink-secondary text-sm">
          {note}
        </p>
      ))}
      {groups.length === 0 && notes.length === 0 ? (
        <p className="text-ink-tertiary text-sm">Chưa có mẫu.</p>
      ) : null}
    </div>
  );
}
