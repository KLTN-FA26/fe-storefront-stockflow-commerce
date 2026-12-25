"use client";

import { STORE_ROUTES } from "@/constants";
import { formatNumber } from "@/lib/format";

import { CoverStep } from "./project-cover";

import type { Gate } from "../project-rules";
import type { ProjectStanding } from "./project-standing";

/**
 * What the customer can do next, from where the project stands: one solid button, and beside it the ask for
 * the approved designs that no quote holds yet. Nothing while the project waits for us.
 */
export function ProjectNextStep({
  standing,
  createGate,
  mayAsk,
  askReady,
  onCreate,
  onAsk,
}: {
  standing: ProjectStanding;
  createGate: Gate;
  /** The customer may ask a quote here: the right, and a project still open. */
  mayAsk: boolean;
  /** The project's requests are read: until then an ask cannot tell a new request from the open one. */
  askReady: boolean;
  onCreate: () => void;
  onAsk: () => void;
}) {
  const { kind, quote, resume, free } = standing;
  const more =
    mayAsk && free > 0 ? (
      <CoverStep look="outline" disabled={!askReady} onClick={onAsk}>
        Xin báo giá {formatNumber(free)} bản còn lại
      </CoverStep>
    ) : null;
  switch (kind) {
    case "empty":
      return createGate.allowed ? (
        <CoverStep onClick={onCreate}>Chọn sản phẩm để bắt đầu</CoverStep>
      ) : (
        <p className="text-support">{createGate.reason}</p>
      );
    case "drafts":
    case "returned":
      return (
        <>
          {resume ? (
            <CoverStep href={STORE_ROUTES.design.detail(resume.id)}>
              {kind === "returned" ? "Sửa bản thiết kế" : "Thiết kế tiếp"}
            </CoverStep>
          ) : null}
          {more}
        </>
      );
    case "ready":
      return mayAsk ? (
        <CoverStep disabled={!askReady || free === 0} onClick={onAsk}>
          Yêu cầu báo giá
        </CoverStep>
      ) : null;
    case "quoted":
      return (
        <>
          {quote ? (
            <CoverStep href={STORE_ROUTES.account.quotes.detail(quote.id)}>Xem báo giá</CoverStep>
          ) : null}
          {more}
        </>
      );
    case "asked":
    case "drafting":
    case "merging":
      return more;
    default:
      return null;
  }
}
