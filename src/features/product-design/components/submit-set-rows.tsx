"use client";

import { Circle, CircleAlert, CircleCheck, CircleX, Info, Loader2 } from "lucide-react";
import Link from "next/link";
import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";

import { designCardView } from "../selectors";
import type { Design } from "../types";
import { needsSale, SaleHelp } from "./sale-help";
import type { BundleStep } from "./studio/submission-bundle";
import type { RowState } from "./submit-set-run";
import { ServerNotes } from "./submit-set-server-notes";

const DRAW_STEPS: readonly BundleStep[] = ["preview", "print", "spec"];
const DRAW_LABELS: Record<BundleStep, string> = {
  preview: "Đang dựng ảnh xem trước…",
  print: "Đang dựng file in…",
  spec: "Đang dựng đặc tả…",
};

type Status = { label: string; icon: typeof Circle; tone: string; spin?: boolean };

function statusOf(row: RowState): Status {
  const busy = { icon: Loader2, tone: "text-accent", spin: true };
  switch (row.kind) {
    case "waiting":
      return { label: "Chờ kiểm tra", icon: Circle, tone: "text-ink-tertiary" };
    case "checking":
      return { label: "Đang kiểm tra…", ...busy };
    case "passed":
      return { label: "Đạt", icon: CircleCheck, tone: "text-positive-ink" };
    case "failed":
      return { label: "Không đạt", icon: CircleX, tone: "text-danger-ink" };
    case "drawing":
      return { label: DRAW_LABELS[row.step], ...busy };
    case "uploading":
      return { label: "Đang tải lên…", ...busy };
    case "uploaded":
      return { label: "Đã tải lên", icon: CircleCheck, tone: "text-positive-ink" };
    case "stopped":
      return { label: "Đã dừng", icon: CircleAlert, tone: "text-danger-ink" };
  }
}

/** The drawing's progress over its three files, in percent. */
const drawn = (step: BundleStep, fraction: number) =>
  ((DRAW_STEPS.indexOf(step) + fraction) / DRAW_STEPS.length) * 100;

/** A design that did not pass: what fails, and the studio to fix it in. */
function FailedChecks({ design, row }: { design: Design; row: RowState & { kind: "failed" } }) {
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-1">
        {row.issues.map((issue, i) => (
          <li
            key={`${issue.ruleId}-${issue.elementId ?? i}`}
            className="text-ink-primary flex items-start gap-2 text-sm"
          >
            <CircleX aria-hidden className="text-danger mt-0.5 size-4 shrink-0" />
            {issue.message}
          </li>
        ))}
      </ul>
      {needsSale(row.issues) ? <SaleHelp design={design} issues={row.issues} /> : null}
      <Button asChild variant="outline" className="min-h-11 self-start rounded-[var(--r-md)] px-4">
        <Link href={STORE_ROUTES.design.detail(design.id)}>Mở để sửa</Link>
      </Button>
    </div>
  );
}

/** Why a design stopped; a design the refusal names has its studio to open again. */
function StoppedRow({ designId, row }: { designId: string; row: RowState & { kind: "stopped" } }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-danger-ink text-sm">{row.message}</p>
      {row.reopen ? (
        <Button
          asChild
          variant="outline"
          className="min-h-11 self-start rounded-[var(--r-md)] px-4"
        >
          <Link href={STORE_ROUTES.design.detail(designId)}>Mở lại thiết kế</Link>
        </Button>
      ) : null}
    </div>
  );
}

/** A design that passed with print notes (e.g. CMYK): shown before the customer confirms. */
function PrintNotes({ row }: { row: RowState & { kind: "passed" } }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-ink-tertiary text-xs font-semibold">Lưu ý khi in</h3>
      <ul className="flex flex-col gap-1">
        {row.notes.map((note, i) => (
          <li
            key={`${note.ruleId}-${note.elementId ?? i}`}
            className="text-ink-secondary flex items-start gap-2 text-sm"
          >
            <Info aria-hidden className="text-info mt-0.5 size-4 shrink-0" />
            {note.message}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SetRow({ design, row }: { design: Design; row: RowState }) {
  const titleId = useId();
  const { title, subtitle } = designCardView(design);
  const { label, icon: Icon, tone, spin } = statusOf(row);
  const failed = row.kind === "failed" || row.kind === "stopped";
  const detail =
    row.kind === "drawing" ||
    failed ||
    (row.kind === "passed" && (row.notes.length > 0 || row.server !== undefined));
  return (
    // No picture: a design's preview is drawn only when it is sent, and the product's photo is not the design.
    <li
      aria-labelledby={titleId}
      className={cn("flex flex-col gap-3 px-4 py-3.5", failed && "bg-danger/5")}
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-full",
            failed ? "bg-danger/10" : "bg-bg-subtle",
            tone,
          )}
        >
          <Icon aria-hidden className={cn("size-4", spin && "animate-spin")} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={titleId} className="text-ink-primary truncate text-sm font-semibold">
            {title}
          </h3>
          <p className="text-ink-secondary truncate text-xs">{subtitle}</p>
        </div>
        <p className={cn("shrink-0 text-sm font-medium", tone)}>{label}</p>
      </div>
      {detail ? (
        <div className="flex flex-col gap-3 pl-12">
          {row.kind === "drawing" ? (
            <Progress
              value={drawn(row.step, row.fraction)}
              role="progressbar"
              aria-label={`Tiến độ ${title}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(drawn(row.step, row.fraction))}
            />
          ) : null}
          {row.kind === "stopped" ? <StoppedRow designId={design.id} row={row} /> : null}
          {row.kind === "failed" ? <FailedChecks design={design} row={row} /> : null}
          {row.kind === "passed" && row.server ? <ServerNotes server={row.server} /> : null}
          {row.kind === "passed" && row.notes.length > 0 ? <PrintNotes row={row} /> : null}
        </div>
      ) : null}
    </li>
  );
}

/** How many of the set passed, failed or still wait: the side panel's count. */
export function SetSummary({
  rows,
  count,
}: {
  rows: Readonly<Record<string, RowState>>;
  count: number;
}) {
  const kinds = Object.values(rows).map((row) => row.kind);
  const passed = kinds.filter((k) => k === "passed" || k === "uploaded").length;
  const failed = kinds.filter((k) => k === "failed" || k === "stopped").length;
  const items = [
    { label: "Đạt", value: passed, tone: "text-positive-ink" },
    { label: "Chưa đạt", value: failed, tone: failed > 0 ? "text-danger-ink" : "text-ink-primary" },
    { label: "Đang chờ", value: Math.max(0, count - passed - failed), tone: "text-ink-primary" },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2">
      {items.map((item) => (
        <div key={item.label} className="bg-bg-subtle rounded-[var(--r-md)] px-3 py-2">
          <dt className="text-ink-tertiary text-xs">{item.label}</dt>
          <dd className={cn("text-lg font-semibold tabular-nums", item.tone)}>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One row per design of the set: its name, variant, where it stands, and what is in its way. */
export function SetRows({
  designs,
  rows,
}: {
  designs: readonly Design[];
  rows: Readonly<Record<string, RowState>>;
}) {
  return (
    <section className="bg-bg-surface border-border-default overflow-hidden rounded-[var(--r-lg)] border shadow-[var(--sh-sm)]">
      <header className="border-border-default flex items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="text-ink-primary text-sm font-semibold">Các bản trong lượt gửi</h2>
        <span className="text-ink-secondary text-xs tabular-nums">{designs.length} bản</span>
      </header>
      <ol aria-label="Các bản gửi duyệt" className="divide-border-default divide-y">
        {designs.map((design) => (
          <SetRow key={design.id} design={design} row={rows[design.id] ?? { kind: "waiting" }} />
        ))}
      </ol>
    </section>
  );
}
