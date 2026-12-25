import { BACKEND_FINAL_LABELS as FINAL } from "@/constants/backend-final-round";
import { FLOW_TEXT } from "@/constants/order-contract-signing-rules-text";
import { QUOTE_SUPPLEMENT_LABELS } from "@/constants/quote-supplement";

import { ApiError } from "@/lib/api/error";
import { formatDate, vnDayOf } from "@/lib/format/date";

import { displayGroup } from "./lifecycle";

import type { Contract } from "./contract-schemas";
import type { Order } from "./types";

/** BE audit 2026-12-04: neither pending merge asks nor unpublished adjustments invite signing. */
export function contractWaitingText(
  contract: Contract | null | undefined,
  quoteNumber?: string | null,
): string | null {
  if (contract?.mergeAskPending) return FINAL.mergeAskPending(quoteNumber);
  return contract?.supplementInPreparation ? FINAL.supplementInPreparation : null;
}

/** The supplementary quote to answer before the contract can be signed (flow audit §6.4), when the customer may see it. */
export function supplementBeforeSigning(
  order: Pick<Order, "status" | "statusGroup" | "openSupplement">,
  contract: Contract | null | undefined,
) {
  const supplement = order.openSupplement ?? contract?.openSupplement;
  const unsigned = displayGroup(order) === "AWAITING_CONTRACT" || contract?.status === "SENT";
  return unsigned && supplement?.visibleToCustomer ? supplement : null;
}

/** The contract is with the customer to sign, nothing about it still being settled. */
const awaitsSignature = (
  order: Pick<Order, "openSupplement">,
  contract: Contract | null | undefined,
): contract is Contract =>
  contract?.status === "SENT" &&
  !contract.signedAt &&
  !contract.mergeAskPending &&
  !contract.supplementInPreparation &&
  !(order.openSupplement ?? contract.openSupplement);

/** The last day to sign has passed: only we can give more time (the BE refuses the signature until then). */
const lateToSign = (contract: Pick<Contract, "overdueToSign" | "signBy">, now: Date) =>
  contract.overdueToSign === true || Boolean(contract.signBy && contract.signBy < vnDayOf(now));

/** What a contract waiting for the customer's signature asks for: the signature, or first more time for it. */
export function signatureAsked(
  order: Pick<Order, "openSupplement">,
  contract: Contract | null | undefined,
  now = new Date(),
): "sign" | "extend" | null {
  if (!awaitsSignature(order, contract)) return null;
  if (lateToSign(contract, now)) return "extend";
  return contract.canSign === false ? null : "sign";
}

/**
 * Where an order stands while its contract is on the way to both signatures, when that says more than the order's own
 * state: what the customer answers first, what they wait for, or that only the company's signature is missing.
 */
export function contractStanding(
  order: Pick<Order, "status" | "statusGroup" | "openSupplement" | "sourceQuoteNumber">,
  contract: Contract | null | undefined,
  now = new Date(),
): { state?: string; says: string } | null {
  if (supplementBeforeSigning(order, contract))
    return { says: QUOTE_SUPPLEMENT_LABELS.beforeSigning };
  const waiting = contractWaitingText(contract, order.sourceQuoteNumber);
  if (waiting) return { says: waiting };
  if (contract?.status === "CUSTOMER_SIGNED" && displayGroup(order) === "AWAITING_CONTRACT")
    return {
      state: "Chờ công ty ký hợp đồng",
      says: "Quý khách đã ký. Hợp đồng có hiệu lực khi công ty hoàn tất ký.",
    };
  const day = contract?.signBy ? formatDate(contract.signBy) : null;
  switch (signatureAsked(order, contract, now)) {
    case "extend":
      return {
        state: "Đã quá hạn ký hợp đồng",
        says: `${day ? `Hạn ký là ngày ${day}. ` : ""}Quý khách nhắn cho chúng tôi để gia hạn.`,
      };
    case "sign":
      return day ? { says: `Quý khách ký chậm nhất ${day} để đơn được xử lý.` } : null;
    default:
      return null;
  }
}

// HOP-DONG-API lifecycle: only SENT may be signed or returned for changes; deadline is a VN calendar day.
export function contractSigningActions(contract: Contract, permitted: boolean, now = new Date()) {
  return {
    overdue: lateToSign(contract, now),
    sign:
      permitted &&
      contract.status === "SENT" &&
      contract.canSign === true &&
      !contract.openSupplement &&
      !contract.revisingFor &&
      !contract.mergeAskPending &&
      !contract.supplementInPreparation,
    change: permitted && contract.status === "SENT" && contract.canRequestChanges === true,
  };
}
const ERRORS: Record<string, string> = {
  CONTRACT_OTP_INVALID: FLOW_TEXT.contractSigningRulesText1,
  CONTRACT_OTP_EXPIRED: FLOW_TEXT.contractSigningRulesText2,
  CONTRACT_OTP_TOO_MANY: FLOW_TEXT.contractSigningRulesText3,
  CONTRACT_NOT_SIGNABLE: FLOW_TEXT.contractSigningRulesText4,
  CONTRACT_SIGN_DEADLINE_PASSED: FLOW_TEXT.contractSigningRulesText5,
  CONTRACT_SIGNED_FILE_REJECTED: FLOW_TEXT.contractSigningRulesText6,
  OPTIMISTIC_LOCK: FLOW_TEXT.contractSigningRulesText7,
  SALES_CONTRACT_STATUS_INVALID: FLOW_TEXT.contractSigningRulesText8,
  CONTRACT_OTP_LOCKED: FLOW_TEXT.contractOtpLocked,
  CONTRACT_INSPECTION_BUSY: FLOW_TEXT.contractInspectionBusy,
};
/**
 * 429 CONTRACT_OTP_LOCKED (BE ContractSignOtps): too many wrong codes over this revision. No code is issued
 * or checked until Sales extend the signing deadline, so asking for a new one is pointless: the customer
 * messages Sales instead.
 */
export const isOtpLocked = (error: unknown) =>
  error instanceof ApiError && error.code === "CONTRACT_OTP_LOCKED";

/**
 * 409 CONTRACT_SUPPLEMENT_IN_PREPARATION: a supplement of the order not sent yet blocks signing. The BE
 * names no number (the customer cannot open it); the customer waits for Sales, or messages them.
 */
export const isSupplementInPreparation = (error: unknown) =>
  error instanceof ApiError && error.code === "CONTRACT_SUPPLEMENT_IN_PREPARATION";

export const isMergeAskPending = (error: unknown) =>
  error instanceof ApiError && error.code === "CONTRACT_MERGE_ASK_PENDING";
export function describeSigningError(error: unknown): string {
  if (error instanceof ApiError && isMergeAskPending(error)) {
    // Prefer the localized refusal.contract.mergeAskPendingCustomer message from BE.
    if (/[À-ỹ]/u.test(error.message)) return error.message;
    return FINAL.mergeAskPending(
      typeof error.details?.quoteNumber === "string" ? error.details.quoteNumber : null,
    );
  }
  if (error instanceof ApiError && error.code === "CONTRACT_SIGNED_FILE_REJECTED") {
    // SignedPdfInspector.Reasons: translate known codes without exposing raw backend messages.
    const reasons: Record<string, string> = {
      EMPTY: FLOW_TEXT.contractSigningRulesText10,
      TOO_LARGE: FLOW_TEXT.contractSigningRulesText11,
      NOT_A_PDF: FLOW_TEXT.contractSigningRulesText12,
      ENCRYPTED: FLOW_TEXT.contractSigningRulesText13,
      MALFORMED: FLOW_TEXT.contractSigningRulesText14,
      NO_DIGITAL_SIGNATURE: FLOW_TEXT.contractSigningRulesText15,
      BYTE_RANGE_INVALID: FLOW_TEXT.contractSigningRulesText16,
      SIGNATURE_UNREADABLE: FLOW_TEXT.contractSigningRulesText17,
      CERTIFICATE_MISSING: FLOW_TEXT.contractSigningRulesText18,
      CONTENT_CHANGED: FLOW_TEXT.contractSigningRulesText19,
      SIGNATURE_INVALID: FLOW_TEXT.contractSigningRulesText20,
      CERTIFICATE_NOT_VALID_AT_SIGNING: FLOW_TEXT.contractSigningRulesText21,
      NOT_WHOLE_DOCUMENT: FLOW_TEXT.contractSigningRulesText22,
      NOT_SENT_DOCUMENT: FLOW_TEXT.contractSigningRulesText23,
    };
    const reason =
      typeof error.details?.reason === "string" ? reasons[error.details.reason] : undefined;
    if (reason) return FLOW_TEXT.contractSigningRulesText24(reason);
  }
  if (error instanceof ApiError && error.code === "CONTRACT_SUPPLEMENT_OPEN") {
    // Flow audit §6.4: a supplementary quote of the order is open; the contract is redrawn after it.
    const quoteNumber =
      typeof error.details?.quoteNumber === "string" ? error.details.quoteNumber : null;
    return QUOTE_SUPPLEMENT_LABELS.openHint(quoteNumber);
  }
  if (isSupplementInPreparation(error)) return QUOTE_SUPPLEMENT_LABELS.inPreparation;
  if (error instanceof ApiError) return ERRORS[error.code] ?? FLOW_TEXT.contractSigningRulesText25;
  return FLOW_TEXT.contractSigningRulesText26;
}

/**
 * Why a revision ended, in the customer's words (BE RevisionView.changeCause). SUPPLEMENT names the
 * supplementary quote and never shows `changeRequestReason` (an internal English note); CUSTOMER_REQUEST
 * - or no cause from an older BE, where every ended revision was the customer's request - shows the
 * customer's own reason; a cause newer than this FE says only that the revision was changed.
 */
export function revisionEndText(revision: {
  changeCause?: string | null | undefined;
  changeRequestReason?: string | null | undefined;
  supplementNumber?: string | null | undefined;
}): string | null {
  const cause = revision.changeCause ?? null;
  if (cause === "SUPPLEMENT")
    return FLOW_TEXT.revisionSupplement(revision.supplementNumber ?? null);
  if (cause !== null && cause !== "CUSTOMER_REQUEST") return FLOW_TEXT.revisionOtherCause;
  return revision.changeRequestReason
    ? FLOW_TEXT.revisionCustomerReason(revision.changeRequestReason)
    : null;
}

export function formatVerificationCode(code: string): string {
  const compact = code.replace(/[\s-]/g, "").toUpperCase();
  return /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{12}$/.test(compact)
    ? `${compact.slice(0, 4)}-${compact.slice(4, 8)}-${compact.slice(8)}`
    : code;
}
