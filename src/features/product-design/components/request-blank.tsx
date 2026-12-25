"use client";

import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";

import { inShowOrder } from "./project-goods";
import { RequestSheet, sheetLines } from "./request-paper";

import type { Design } from "../types";

/** More lines than this and the empty form is longer than the designs it is for. */
const SHOWN = 4;

/** A line left to be written on, as on a printed form. */
const Blank = () => (
  <span
    aria-hidden="true"
    className="border-ink-tertiary mb-1 min-w-12 flex-1 self-end border-b border-dotted"
  />
);

function BlankField({ name, unit }: { name: string; unit?: string }) {
  return (
    <p className="text-note flex min-h-7 gap-2.5">
      <span className="text-ink-secondary">{name}</span>
      <Blank />
      {unit}
    </p>
  );
}

/**
 * The request nobody has written yet: the designs it would be for, and what will be asked of the customer, so the way to
 * a quote is seen from the first design on. It is filled in in its own dialog.
 */
export function RequestBlank({
  designs,
  ready,
  onFill,
}: {
  designs: readonly Design[];
  /** At least one design is approved: it can be sent. */
  ready: boolean;
  onFill: () => void;
}) {
  const lines = inShowOrder(designs);
  const more = lines.length - SHOWN;
  return (
    <RequestSheet
      id="project-quote-blank"
      title="Yêu cầu báo giá"
      note={
        <span className="text-ink-secondary">
          {ready ? "Mỗi bản một số thùng, chung nơi giao." : "Gửi được khi có bản đã duyệt."}
        </span>
      }
    >
      <ul className={sheetLines}>
        {lines.slice(0, SHOWN).map((design) => (
          <li key={design.id} className="py-3">
            <p className="text-note font-semibold break-words">{design.name}</p>
            <BlankField name="Số thùng" />
          </li>
        ))}
        {more > 0 ? (
          <li className="text-note text-ink-secondary py-3">và {formatNumber(more)} bản nữa</li>
        ) : null}
      </ul>
      <div className="mt-3 grid gap-1.5">
        <BlankField name="Ngày giao" />
        <BlankField name="Nơi giao" />
      </div>
      {ready ? (
        <Button type="button" variant="outline" className="mt-5" onClick={onFill}>
          Điền và gửi
        </Button>
      ) : null}
    </RequestSheet>
  );
}
