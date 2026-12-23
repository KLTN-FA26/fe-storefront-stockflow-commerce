"use client";

import { useState } from "react";

import { Alert, Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import type { ArtworkKind } from "../../schemas-artwork";
import { RetryButton } from "../design-list-states";
import { ArtworkThumb } from "./artwork-thumb";
import { useArtworkLibrary, type ArtworkChoice } from "./use-artwork-library";

/** Drawings a group shows before "Xem tất cả". */
const SHORT = 3;
const TILE_GRID = "grid grid-cols-3 gap-2";

/**
 * The design library in a tool panel, by group: each drawing in the colours it would take, the first three of a group
 * until "Xem tất cả". Drawings the chosen print method cannot print are left out, and a line says how many and why.
 */
export function ArtworkGallery({
  kind,
  onPick,
  selectedKey,
  disabled = false,
}: {
  kind: ArtworkKind;
  onPick: (choice: ArtworkChoice) => void;
  /** The drawing in use, where one at a time is (a background). */
  selectedKey?: string | undefined;
  disabled?: boolean;
}) {
  const { groups, reason, ground, status, retry, retrying } = useArtworkLibrary(kind);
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
      <div role="status" aria-label="Đang tải kho mẫu" className={TILE_GRID}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="aspect-square rounded-[var(--r-md)]" />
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
              <h3 className="text-ink-primary text-sm font-semibold">{group.name}</h3>
              {items.length > SHORT ? (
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
            <div className={TILE_GRID}>
              {(all ? items : items.slice(0, SHORT)).map((choice) => {
                const { item, colors } = choice;
                const chosen = item.key === selectedKey;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.name}
                    title={item.name}
                    {...(selectedKey === undefined ? {} : { "aria-pressed": chosen })}
                    disabled={disabled}
                    onClick={() => onPick(choice)}
                    className={cn(
                      "hover:border-border-strong focus-visible:ring-accent aspect-square min-h-11 overflow-hidden rounded-[var(--r-md)] border outline-none focus-visible:ring-2 disabled:cursor-default disabled:opacity-50",
                      chosen ? "border-accent ring-accent ring-1" : "border-border-default",
                    )}
                  >
                    <ArtworkThumb
                      item={item}
                      colors={colors}
                      ground={ground}
                      tile={kind === "BACKGROUND"}
                    />
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
      {reason ? (
        <p className="text-ink-secondary text-sm">{reason}</p>
      ) : groups.length === 0 ? (
        <p className="text-ink-tertiary text-sm">Chưa có mẫu.</p>
      ) : null}
    </div>
  );
}
