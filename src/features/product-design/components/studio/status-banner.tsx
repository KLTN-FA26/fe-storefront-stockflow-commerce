"use client";

import { formatDateTime } from "@/lib/format";

import { isReturned } from "../../lifecycle";
import { ChatAboutButton } from "../chat-about-button";
import { DesignQuoteEntryButton } from "../design-quote-entry-button";
import { AddToProjectQuoteButton } from "../add-to-project-quote-button";
import type { Design } from "../../types";
import { confirmedPrintText } from "../../print-labels";
import { ReadOnlyBanner } from "./read-only-banner";
import { ReturnedBlock } from "./returned-block";
import { WithdrawButton } from "./withdraw-button";

/** An instant as the customer reads it (Asia/Ho_Chi_Minh); "—" when it cannot be read. */
const timeOf = (iso: string | null | undefined) =>
  iso && !Number.isNaN(Date.parse(iso)) ? formatDateTime(iso) : "—";

/**
 * "Đã duyệt lúc …", what the Production Coordinator confirmed it is printed with (SF-9, FE-02 §A9 `print.confirmed`:
 * "In lụa · Một mặt · 2 màu (2 bản)"), and the design's own SKU (BE-2).
 */
function ApprovedLine({ design }: { design: Design }) {
  const sku = design.customerSku;
  const confirmed = design.print?.confirmed;
  return (
    <>
      {`Đã duyệt lúc ${timeOf(design.approvedAt)}`}
      {confirmed ? ` · ${confirmedPrintText(confirmed, design.print?.modelKind)}` : null}
      {sku ? (
        <>
          {" · SKU riêng "}
          <span className="font-mono text-xs break-all">{sku}</span>
        </>
      ) : null}
    </>
  );
}

/**
 * Where the design stands, under the studio's header (spec §6.4): why a returned draft came back
 * and when; that a submitted design waits for the reviewer (Production Coordinator) since it was sent; when an
 * approved one was approved. An approved design offers "Thêm vào yêu cầu báo giá của dự án" too (only a project asks a quote, BE PR #560). Nothing
 * for a plain draft.
 */
export function StatusBanner({ design }: { design: Design }) {
  if (isReturned(design) && design.lastReturn)
    return <ReturnedBlock lastReturn={design.lastReturn} />;
  if (design.status === "SALES_REVIEW") {
    return (
      <ReadOnlyBanner action={<WithdrawButton design={design} />}>
        {`Chờ Sale xem — gửi lúc ${timeOf(design.submittedAt)}`}
      </ReadOnlyBanner>
    );
  }
  if (design.status === "PENDING_REVIEW") {
    return (
      <ReadOnlyBanner>{`Chờ duyệt kỹ thuật — gửi lúc ${timeOf(design.submittedAt)}`}</ReadOnlyBanner>
    );
  }
  if (design.status === "APPROVED") {
    return (
      <ReadOnlyBanner
        action={
          <div className="flex flex-wrap items-center gap-2">
            <AddToProjectQuoteButton design={design} className="px-3" />
            {/* In no project: "Xin báo giá" picks or makes one first (UX round 3, K3). */}
            <DesignQuoteEntryButton design={design} className="px-3" />
            <ChatAboutButton kind="DESIGN" id={design.id} name={design.name} className="px-3" />
          </div>
        }
      >
        <ApprovedLine design={design} />
      </ReadOnlyBanner>
    );
  }
  return null;
}
