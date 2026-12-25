"use client";

import { formatDate, formatNumber } from "@/lib/format";

import { isUnderReview } from "../lifecycle";
import { standingName, standingRest, type ProjectStanding } from "./project-standing";

import type { ReactNode } from "react";
import type { Design } from "../types";

/** What the quote that answered the project says of itself, in words; the page reads it (another feature's). */
export interface QuoteSaid {
  /** Where its request's own steps say it stands; null once it is answered, or where they cannot be read. */
  state: "waiting" | "expired" | null;
  total: string | null;
  /** The last day it holds. */
  until: string | null;
}

/** Draws with what the quote says; undefined while that is read. */
export type WithQuote = (
  asked: { requestId: string; quoteId: string },
  draw: (said: QuoteSaid | null | undefined) => ReactNode,
) => ReactNode;

const QUOTE_STATE = {
  waiting: "Chờ Quý khách trả lời báo giá",
  expired: "Báo giá đã hết hiệu lực",
} as const;

/** " gửi ngày 03/11/2026": the day the designs with us were sent, or the first of them when sent on several. */
function sentWords(designs: readonly Design[]): string {
  const sent = designs
    .filter(({ status }) => isUnderReview(status))
    .flatMap(({ submittedAt }) => submittedAt ?? [])
    .toSorted();
  const [first] = sent;
  if (!first) return "";
  const day = formatDate(first);
  return ` gửi ${sent.some((at) => formatDate(at) !== day) ? "từ " : ""}ngày ${day}`;
}

/** What the project's standing asks of the customer, or what we are doing meanwhile, in a sentence. */
function sayOf(
  standing: ProjectStanding,
  designs: readonly Design[],
  said: QuoteSaid | null,
): string {
  const { kind, resume, returned, request, quote } = standing;
  switch (kind) {
    case "empty":
      return "Chọn một sản phẩm, đặt logo và chữ lên đó, rồi gửi duyệt.";
    case "drafts":
      return "Khi đã ưng ý, mở bản nháp rồi bấm “Gửi duyệt”.";
    case "returned":
      return `${resume?.name ?? "Bản thiết kế"}: ${resume?.lastReturn?.reason ?? ""}${
        returned > 1 ? ` (và ${formatNumber(returned - 1)} bản nữa)` : ""
      }`;
    case "review":
      return `Chúng tôi đang kiểm tra ${formatNumber(standing.waiting)} bản${sentWords(designs)}. Quý khách nhận thông báo khi có kết quả.`;
    case "ready": {
      const rest = standingRest(standing);
      return `Điền số thùng và nơi giao để nhận báo giá cho các bản đã duyệt.${rest ? ` Còn ${rest}.` : ""}`;
    }
    case "asked":
      // How far we are with it is on its slip.
      return `Chúng tôi đang xử lý yêu cầu${request ? ` gửi ngày ${formatDate(request.requestedAt)}` : ""}.`;
    case "merging":
      return "Các bản vừa chọn sẽ nằm chung trong báo giá đang làm.";
    case "drafting":
      return "Nhân viên kinh doanh đang soạn báo giá từ yêu cầu của Quý khách.";
    case "quoted":
      return `Báo giá ${[
        `${quote?.number || "của dự án"} gồm ${formatNumber(request?.lineCount ?? 0)} bản`,
        said?.total,
        // An answered one holds whatever its day says.
        said?.state && said.until ? `hiệu lực đến ${said.until}` : null,
      ]
        .filter(Boolean)
        .join(", ")}.`;
    case "closed":
      return "Dự án không nhận thêm bản mới. Bản đã duyệt vẫn xin báo giá được.";
  }
}

/** Where the project stands, on its cover: a name and a sentence. A quote is told in the same words as on its slip. */
export function CoverStanding({
  standing,
  designs,
  withQuote,
}: {
  standing: ProjectStanding;
  designs: readonly Design[];
  withQuote?: WithQuote | undefined;
}) {
  const { kind, quote, request } = standing;
  const draw = (said: QuoteSaid | null | undefined) => (
    // Its place is kept while the quote is read: no state is shown that the next moment takes back.
    <div className={said === undefined ? "invisible" : undefined}>
      <h2 className="text-section font-semibold text-balance">
        {said?.state ? QUOTE_STATE[said.state] : standingName(standing)}
      </h2>
      <p className="text-read mt-1 max-w-[40em] text-pretty">
        {sayOf(standing, designs, said ?? null)}
      </p>
    </div>
  );
  return kind === "quoted" && quote && request && withQuote
    ? withQuote({ requestId: request.id, quoteId: quote.id }, draw)
    : draw(null);
}
