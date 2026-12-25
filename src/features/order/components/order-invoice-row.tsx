"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";

import { DocumentDownloadButton } from "@/components/storefront/document-download-button";
import { ToneWord } from "@/components/storefront/tone-badge";
import { Button } from "@/components/ui/button";
import { getMyEInvoiceAgreement } from "@/lib/documents";
import {
  describeEInvoiceError,
  errorNoticeStatusMeta,
  getMyEInvoiceFile,
  invoiceNumberText,
  invoiceStatusMeta,
  invoiceTypeLabel,
  useMyEInvoiceErrorNotices,
  type CustomerEInvoice,
  type EInvoiceFileKind,
  type EInvoiceReference,
} from "@/lib/einvoices";
import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { cn } from "@/lib/cn";

export const invoiceAnchor = (invoice: Pick<CustomerEInvoice, "id">) => `einvoice-${invoice.id}`;

const LINK = "font-semibold underline underline-offset-4";

/**
 * Liên kết tới một hóa đơn khác của đơn mà BE nêu (`replaces` / `replacedBy`). Hiện số hóa đơn
 * khách thấy trên dòng kia (`numberOf`); `code` của BE là mã nội bộ, chỉ dùng khi dòng kia không
 * có trong danh sách.
 */
function InvoiceLink({
  reference,
  numberOf,
}: {
  reference: EInvoiceReference;
  numberOf?: ((id: string) => string | undefined) | undefined;
}) {
  return (
    <a href={`#${invoiceAnchor(reference)}`} className={LINK}>
      {numberOf?.(reference.id) ?? reference.code}
    </a>
  );
}

/**
 * Thông báo hóa đơn ghi sai tên / địa chỉ (Mẫu 04/SS-HĐĐT, TT 91/2026 Điều 10 khoản 1a; SF-03): hóa
 * đơn giữ nguyên giá trị, đây là thông tin đúng. Trạng thái chỉ nói "đã gửi cơ quan thuế" khi BE ghi
 * như vậy (`errorNoticeStatusMeta`). Không có thông báo: không hiện gì.
 */
function InvoiceErrorNotices({ invoiceId }: { invoiceId: string }) {
  const query = useMyEInvoiceErrorNotices(invoiceId);
  if (query.isError) {
    return (
      <p className="text-ink-secondary flex flex-wrap items-center gap-x-3">
        Chưa tải được thông báo sai sót của hóa đơn này.
        <Button
          type="button"
          variant="link"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          Thử lại
        </Button>
      </p>
    );
  }
  const notices = query.data ?? [];
  if (notices.length === 0) return null;
  return (
    <ul className="space-y-3" aria-label="Thông báo sai sót của hóa đơn">
      {notices.map((notice) => (
        <li key={notice.id} className="border-border-default space-y-1 border-t pt-3">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
            Thông báo sai sót {notice.formName ?? "04/SS-HĐĐT"}
            <ToneWord {...errorNoticeStatusMeta(notice)} />
          </p>
          <p className="max-w-[44em] text-pretty">
            {notice.correctBuyerName || notice.correctBuyerAddress
              ? "Hóa đơn ghi sai thông tin người mua nhưng vẫn giữ nguyên giá trị. Thông tin đúng là:"
              : "Hóa đơn ghi sai thông tin người mua nhưng vẫn giữ nguyên giá trị."}
          </p>
          {notice.correctBuyerName ? <p>Tên người mua: {notice.correctBuyerName}</p> : null}
          {notice.correctBuyerAddress ? <p>Địa chỉ: {notice.correctBuyerAddress}</p> : null}
          {notice.reason ? (
            <p className="text-ink-secondary whitespace-pre-line">{notice.reason}</p>
          ) : null}
          {notice.recordedAt ? (
            <p className="text-ink-secondary tabular-nums">
              Ghi nhận lúc {formatDateTime(notice.recordedAt)}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/**
 * Một hóa đơn của đơn: số, loại, ngày, trạng thái, tải PDF / XML. Hóa đơn "Đã bị thay thế" chỉ tới
 * hóa đơn đã thay nó (`replacedBy`), hóa đơn thay thế chỉ về hóa đơn nó thay (`replaces`) — BE nêu
 * từng mắt xích, không suy đoán.
 */
export function InvoiceRow({
  invoice,
  delivery,
  numberOf,
}: {
  invoice: CustomerEInvoice;
  /** Which of the order's deliveries it is for. */
  delivery?: number | undefined;
  /** Số hiển thị của một hóa đơn khác cùng đơn, theo id (undefined khi không có trong danh sách). */
  numberOf?: ((id: string) => string | undefined) | undefined;
}) {
  const [busy, setBusy] = useState<EInvoiceFileKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const meta = invoiceStatusMeta(invoice);
  // Another one stands in its place: its figures are not to be counted with the rest, and the line below says why.
  const replaced = invoice.status === "REPLACED";
  const open = async (kind: EInvoiceFileKind) => {
    setBusy(kind);
    setError(null);
    try {
      const link = await getMyEInvoiceFile(invoice.id, kind);
      window.open(link.url, "_blank", "noopener,noreferrer");
    } catch (failure: unknown) {
      setError(describeEInvoiceError(failure));
    } finally {
      setBusy(null);
    }
  };
  return (
    <li
      id={invoiceAnchor(invoice)}
      className="text-note grid scroll-mt-[var(--sticky-top)] gap-x-10 gap-y-3 py-5 @2xl:grid-cols-[minmax(0,1fr)_auto_auto]"
    >
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span
            className={cn(
              "text-support font-semibold tabular-nums",
              replaced && "text-ink-secondary",
            )}
          >
            {invoiceNumberText(invoice)}
          </span>
          {replaced ? null : <ToneWord {...meta} />}
        </p>
        <p className="text-ink-secondary tabular-nums">
          {invoiceTypeLabel(invoice)} · {formatDate(invoice.issueDate)}
          {delivery === undefined ? "" : ` · Lần giao ${delivery}`}
        </p>
      </div>
      <p className="tabular-nums @2xl:text-right">
        <span className={cn("text-support block font-semibold", replaced && "text-ink-secondary")}>
          {formatMoney(invoice.grandTotal)}
        </span>{" "}
        <span className="text-ink-secondary">đã có thuế GTGT</span>
      </p>
      <div className="flex gap-2">
        {(["PDF", "XML"] as const).map((kind) => (
          <Button
            key={kind}
            type="button"
            variant="outline"
            disabled={busy !== null}
            aria-label={`Tải ${kind} hóa đơn ${invoiceNumberText(invoice)}`}
            onClick={() => void open(kind)}
          >
            <FileDown aria-hidden className="size-4" /> {kind}
          </Button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-danger-ink col-span-full">
          {error}
        </p>
      ) : null}
      <div className="col-span-full space-y-3 empty:hidden">
        {invoice.replaces ? (
          <p>
            Thay thế cho <InvoiceLink reference={invoice.replaces} numberOf={numberOf} />.
          </p>
        ) : null}
        {replaced ? (
          <p>
            {invoice.replacedBy ? (
              <>
                Đã được thay bằng hóa đơn{" "}
                <InvoiceLink reference={invoice.replacedBy} numberOf={numberOf} />.
              </>
            ) : (
              "Đã được thay bằng hóa đơn khác."
            )}
          </p>
        ) : null}
        <InvoiceErrorNotices invoiceId={invoice.id} />
        {invoice.type === "ADJUSTMENT" || invoice.type === "REPLACEMENT" ? (
          // The agreement both companies sign for this correction (documents/endpoints.md 7c).
          <DocumentDownloadButton
            kind="einvoiceAgreement"
            label="Tải biên bản thỏa thuận"
            ariaLabel={`Tải biên bản thỏa thuận ${invoiceTypeLabel(invoice).toLowerCase()} ${invoiceNumberText(invoice)}`}
            load={() => getMyEInvoiceAgreement(invoice.id, invoiceNumberText(invoice))}
          />
        ) : null}
      </div>
    </li>
  );
}
