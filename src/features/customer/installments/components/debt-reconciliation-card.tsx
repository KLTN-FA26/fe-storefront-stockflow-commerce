"use client";

import { useState } from "react";

import { DatePicker } from "@/components/shared/DatePicker";
import { DocumentDownloadButton } from "@/components/storefront/document-download-button";
import { cn } from "@/lib/cn";
import { getMyDebtReconciliation } from "@/lib/documents";
import { vnDayOf } from "@/lib/format/date";

import { sheet } from "../../shared/sheet";

/**
 * The period a reconciliation covers by default: from the first day of this year to today, in
 * Vietnam. Debts are reconciled at least at year end (the closing balance the audit asks for);
 * the customer narrows it to a month or a quarter with the pickers.
 */
export function defaultReconciliationPeriod(now: Date = new Date()): { from: string; to: string } {
  const to = vnDayOf(now);
  return { from: `${to.slice(0, 4)}-01-01`, to };
}

/** Why the chosen period cannot be asked for, mirroring the BE's 400; null when it can. */
export function reconciliationPeriodError(from: string, to: string, today: string): string | null {
  if (!from || !to) return "Quý khách chọn đủ ngày bắt đầu và ngày kết thúc.";
  if (to > today) return "Ngày kết thúc không được sau hôm nay.";
  if (from > to) return "Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.";
  return null;
}

/**
 * "Biên bản đối chiếu công nợ" (documents/endpoints.md 6c): the customer's own books over a period
 * they choose, as the PDF both companies sign. The BE takes no customer id here, so it can only ever
 * read the caller's. Where the page has no slip to lay beside its list, it lies there itself as a `paper`.
 */
export function DebtReconciliationCard({
  paper = false,
  className,
}: {
  paper?: boolean;
  className?: string;
}) {
  const today = vnDayOf(new Date());
  const [period, setPeriod] = useState(() => defaultReconciliationPeriod());
  const problem = reconciliationPeriodError(period.from, period.to, today);
  const label = "text-note mb-1.5 block font-semibold";

  return (
    <section
      aria-labelledby="debt-reconciliation-heading"
      {...(paper ? sheet : {})}
      className={cn(
        paper && "bg-bg-surface text-ink-primary px-6 pt-5 pb-6 shadow-[var(--sh-leaf)]",
        className,
      )}
    >
      <h2 id="debt-reconciliation-heading" className="text-sub font-semibold">
        Biên bản đối chiếu công nợ
      </h2>
      <p className="text-note text-ink-secondary mt-1 max-w-[44em] text-pretty">
        Số phải trả, đã trả và còn nợ theo hợp đồng trong kỳ Quý khách chọn, để hai bên ký xác nhận.
      </p>
      <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className={paper ? "min-w-36 flex-1" : "w-44"}>
          <label htmlFor="reconciliation-from" className={label}>
            Từ ngày
          </label>
          <DatePicker
            id="reconciliation-from"
            value={period.from}
            max={period.to || today}
            onChange={(from) => setPeriod((current) => ({ ...current, from }))}
          />
        </div>
        <div className={paper ? "min-w-36 flex-1" : "w-44"}>
          <label htmlFor="reconciliation-to" className={label}>
            Đến ngày
          </label>
          <DatePicker
            id="reconciliation-to"
            value={period.to}
            min={period.from || undefined}
            max={today}
            onChange={(to) => setPeriod((current) => ({ ...current, to }))}
          />
        </div>
        {problem ? (
          <p role="alert" className="text-danger-ink text-note flex min-h-11 items-center">
            {problem}
          </p>
        ) : (
          <DocumentDownloadButton
            kind="debtReconciliation"
            label="Tải biên bản đối chiếu"
            load={() => getMyDebtReconciliation(period.from, period.to)}
          />
        )}
      </div>
    </section>
  );
}
