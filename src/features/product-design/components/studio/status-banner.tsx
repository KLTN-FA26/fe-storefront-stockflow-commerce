"use client";

import { formatDateTime } from "@/lib/format";

import { isReturned } from "../../lifecycle";
import { ChatAboutButton } from "../chat-about-button";
import { DesignQuoteEntryButton } from "../design-quote-entry-button";
import { AddToProjectQuoteButton } from "../add-to-project-quote-button";
import type { Design } from "../../types";
import { ReadOnlyBanner } from "./read-only-banner";
import { StatusStrip } from "./status-strip";
import { SubmittedFiles } from "./submitted-files";

/** An instant as the customer reads it (Asia/Ho_Chi_Minh); "—" when it cannot be read. */
const timeOf = (iso: string | null | undefined) =>
  iso && !Number.isNaN(Date.parse(iso)) ? formatDateTime(iso) : "—";

/** "Đã duyệt lúc …", with the design's own SKU the design itself carries (BE-2). */
function ApprovedLine({ design }: { design: Design }) {
  const sku = design.customerSku;
  return (
    <>
      {`Đã duyệt lúc ${timeOf(design.approvedAt)}`}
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
 * approved one was approved. A sent design also offers the files it was sent with, an approved
 * one "Thêm vào yêu cầu báo giá của dự án" too (only a project asks a quote, BE PR #560). Nothing
 * for a plain draft.
 */
export function StatusBanner({ design }: { design: Design }) {
  if (isReturned(design) && design.lastReturn) {
    const { reason, returnedAt } = design.lastReturn;
    return <StatusStrip>{`Bị trả lại lúc ${timeOf(returnedAt)}: ${reason}`}</StatusStrip>;
  }
  if (design.status === "PENDING_REVIEW") {
    return (
      <ReadOnlyBanner action={<SubmittedFiles designId={design.id} />}>
        {`Đang chờ duyệt — gửi lúc ${timeOf(design.submittedAt)}`}
      </ReadOnlyBanner>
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
            <SubmittedFiles designId={design.id} approved />
          </div>
        }
      >
        <ApprovedLine design={design} />
      </ReadOnlyBanner>
    );
  }
  return null;
}
