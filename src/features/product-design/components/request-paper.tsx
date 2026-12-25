"use client";

import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";

import { stateName } from "./design-words";
import { AnsweringQuoteLink, statusMetaOf } from "./quote-request-status";

import type { Design, ProjectQuoteRequest } from "../types";
import type { ReactNode } from "react";

/** A slip of paper beside the designs: what is asked for them, or waits to be filled in. */
export function RequestSheet({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  /** Where it stands, under its title. */
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      data-sheet=""
      className="bg-bg-surface text-ink-primary px-6 pt-5 pb-6 shadow-[var(--sh-leaf)]"
    >
      <h2 id={id} className="text-sub font-semibold">
        {title}
      </h2>
      {note ? <p className="text-note mt-0.5">{note}</p> : null}
      {children}
    </section>
  );
}

export const sheetLines = "divide-border-default border-border-default mt-4 divide-y border-y";

const pieces = (cartons: number, unitsPerCarton: number | null | undefined) =>
  unitsPerCarton ? `, ${formatNumber(cartons * unitsPerCarton)} cái` : "";

function Lines({
  request,
  designs,
}: {
  request: ProjectQuoteRequest;
  designs: readonly Design[] | undefined;
}) {
  const names = request.lines.map((line) => line.designName);
  return (
    <ul aria-label="Các bản trong yêu cầu" className={sheetLines}>
      {request.lines.map((line) => {
        const design = designs?.find(({ id }) => id === line.designId);
        const returned = line.designStatus === "DRAFT" && !!line.returnReason;
        // Its code only where the name alone does not tell two lines apart.
        const twin = names.filter((name) => name === line.designName).length > 1;
        return (
          <li key={line.designId} className="text-note py-3">
            <p className="font-semibold break-words">{line.designName}</p>
            <p className="tabular-nums">
              {formatNumber(line.cartons)} thùng
              <span className="text-ink-secondary">
                {pieces(line.cartons, design?.unitsPerCarton)}
              </span>
            </p>
            {twin && line.customerSku ? (
              <p className="text-ink-secondary break-all">{line.customerSku}</p>
            ) : null}
            {line.designStatus === "APPROVED" ? null : (
              <p className="text-ink-secondary text-pretty">
                <span className={cn("font-semibold", returned && "text-warning-ink")}>
                  {stateName(line.designStatus, returned)}
                </span>
                {/* Why is told with the design itself, when it is on this page. */}
                {line.returnReason && !design ? `: ${line.returnReason}` : null}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** The days it was asked for, one under another when it comes in several deliveries. */
function daysOf({
  desiredDeliveryDate,
  desiredDeliveryDates,
  desiredBatchCount,
}: ProjectQuoteRequest): string[] {
  const dates = desiredDeliveryDates ?? [];
  if (dates.length > 1) return dates.map((day, index) => `Đợt ${index + 1}: ${formatDate(day)}`);
  const day = dates[0] ?? desiredDeliveryDate;
  return [
    ...(day ? [formatDate(day)] : []),
    ...(desiredBatchCount == null ? [] : [`Chia ${formatNumber(desiredBatchCount)} đợt giao`]),
  ];
}

/** When and where to: what was asked, not what is agreed, which the contract says. */
function Delivery({ request }: { request: ProjectQuoteRequest }) {
  if (request.merge) return null;
  const days = daysOf(request);
  const place = request.deliveryAddressLabel;
  if (days.length === 0 && !place) return null;
  return (
    <dl className="text-note mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5">
      {days.length > 0 ? (
        <>
          <dt className="text-ink-secondary">Ngày giao</dt>
          <dd className="tabular-nums">
            {days.map((day) => (
              <span key={day} className="block">
                {day}
              </span>
            ))}
          </dd>
        </>
      ) : null}
      {place ? (
        <>
          <dt className="text-ink-secondary">Nơi giao</dt>
          <dd className="text-pretty break-words">{place}</dd>
        </>
      ) : null}
    </dl>
  );
}

/** One request that is with us, or that a quote has answered: its lines, its delivery, how far it is. */
export function RequestPaper({
  request,
  designs,
  stateTold,
  merge,
  progress,
  notices,
  actions,
}: {
  request: ProjectQuoteRequest;
  designs: readonly Design[] | undefined;
  /** The page's cover says where this one stands. */
  stateTold: boolean;
  /** What became of it as a merge ask, with the way to take that back. */
  merge?: ReactNode;
  progress?: ReactNode;
  notices?: ReactNode;
  actions?: ReactNode;
}) {
  const waiting = request.status === "OPEN" && request.approvedCount < request.lineCount;
  return (
    <RequestSheet
      id={`project-quote-title-${request.id}`}
      title="Yêu cầu báo giá"
      note={
        stateTold ? (
          <span className="text-ink-secondary">Gửi ngày {formatDate(request.requestedAt)}</span>
        ) : (
          <>
            <span className="font-semibold">{statusMetaOf(request).label}</span>
            <span className="text-ink-secondary">, gửi ngày {formatDate(request.requestedAt)}</span>
          </>
        )
      }
    >
      <Lines request={request} designs={designs} />
      <Delivery request={request} />
      {waiting ? (
        <p className="text-note mt-3 text-pretty">
          Đã duyệt {formatNumber(request.approvedCount)}/{formatNumber(request.lineCount)} bản. Báo
          giá được lập khi mọi bản đã duyệt.
        </p>
      ) : null}
      {merge ? <div className="mt-4">{merge}</div> : null}
      {/* The cover that tells its state also leads to its quote. */}
      {stateTold ? null : <AnsweringQuoteLink request={request} />}
      {progress}
      {notices ? <div className="mt-4 grid gap-3 empty:hidden">{notices}</div> : null}
      {actions ? <div className="mt-5 flex flex-wrap gap-3">{actions}</div> : null}
    </RequestSheet>
  );
}

/** "Ly giấy Nắng Sớm 28 thùng, Hộp bánh Gạch Bông 18 thùng": all that a request asks for, in a line. */
export const asked = ({ lines }: ProjectQuoteRequest) =>
  lines.map(({ designName, cartons }) => `${designName} ${formatNumber(cartons)} thùng`).join(", ");

/** Requests that ended without a quote: what they were, said quietly under the paper. */
export function PastRequests({
  requests,
  mergeOf,
}: {
  requests: readonly ProjectQuoteRequest[];
  mergeOf: (request: ProjectQuoteRequest) => ReactNode;
}) {
  if (requests.length === 0) return null;
  return (
    <section aria-labelledby="project-past-requests" className="text-note px-6">
      <h2 id="project-past-requests" className="font-semibold">
        Yêu cầu trước đây
      </h2>
      <ul className="mt-2 grid gap-3">
        {requests.map((request) => (
          <li key={request.id} className="text-ink-secondary">
            <p>
              Đã đóng{request.closedAt ? ` ngày ${formatDate(request.closedAt)}` : ""}
              {/* One withdrawn has none left: dropping its lines is what closed it. */}
              {request.lines.length > 0 ? `: ${asked(request)}` : null}
            </p>
            {mergeOf(request)}
          </li>
        ))}
      </ul>
    </section>
  );
}
