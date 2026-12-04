import { PackageOpen } from "lucide-react";
import { RETURN_NEXT_STEP_LABELS as R } from "@/constants/return-next-step";
import { BACKEND_FINAL_LABELS as FINAL } from "@/constants/backend-final-round";
import { Alert } from "@/components/shared";
import { formatDate } from "@/lib/format/date";
import {
  custodyChoiceText,
  goodsReceived,
  refundOutcome,
  refusalReasonText,
  returnStatusMeta,
  type CustomerReturn,
} from "@/lib/returns";

/**
 * Yêu cầu xong mà không hoàn tiền (WF-05 Q-4, SF-01): lý do trong danh sách cố định và ghi chú công
 * khai của Sales — văn bản trả lời khiếu nại của khách. Hàng đã gửi về mà không được hoàn vẫn là của
 * khách (không có thoả thuận trả hàng): Sales liên hệ để gửi trả hoặc huỷ hộ có biên bản.
 */
function NotRefunded({ request }: { request: CustomerReturn }) {
  const outcome = refundOutcome(request);
  const reason = refusalReasonText(request);
  const goodsBack = goodsReceived(request);
  return (
    <Alert tone="info" title={returnStatusMeta(request).label}>
      <span className="block">
        {outcome === "REFUSED" ? (reason ? R.refusedReason(reason) : R.refused) : R.nothing}
      </span>
      {request.refusalNote ? (
        <span className="mt-1 block whitespace-pre-line">{request.refusalNote}</span>
      ) : null}
      {goodsBack || request.custodyChoice ? (
        // WF-05 Q-4 (audit r2 returns H1): lựa chọn Sales đã ghi, hoặc Sales sẽ liên hệ
        <span className="mt-1 block">{custodyChoiceText(request)}</span>
      ) : null}
      <span className="mt-1 block">{R.needHelp}</span>
    </Alert>
  );
}

/**
 * Yêu cầu có hoàn tiền mà một phần hàng không được hoàn (audit r3 RAD-1, money L-6): lý do Sales nêu, và — vì thùng tính
 * theo từng SKU — phần hàng đó vẫn của khách, theo lựa chọn Sales đã ghi (`custodyChoice`).
 */
function PartlyNotRefunded({ request }: { request: CustomerReturn }) {
  const reason = refusalReasonText(request);
  return (
    <Alert tone="info" title={returnStatusMeta(request).label}>
      <span className="block">{reason ? R.partlyReason(reason) : R.partly}</span>
      {request.refusalNote ? (
        <span className="mt-1 block whitespace-pre-line">{request.refusalNote}</span>
      ) : null}
      {request.custodyChoice ? (
        <span className="mt-1 block">{custodyChoiceText(request, true)}</span>
      ) : null}
      <span className="mt-1 block">{R.needHelp}</span>
    </Alert>
  );
}

/** Việc khách cần làm / đang chờ, theo trạng thái (17 §4.10). */
export function ReturnNextStep({ request }: { request: CustomerReturn }) {
  const meta = returnStatusMeta(request);
  const outcome = refundOutcome(request);
  if (outcome === "REFUSED" || outcome === "NOTHING_TO_REFUND") {
    return <NotRefunded request={request} />;
  }
  if (outcome === "REFUNDED" && (request.custodyChoice || request.refusalReason)) {
    return <PartlyNotRefunded request={request} />;
  }
  if (request.status === "AWAITING_RETURN") {
    return (
      <Alert tone="warning" title={R.returnTitle}>
        <PackageOpen aria-hidden className="mr-1 inline size-3.5" />
        {R.returnGoods}
        {request.returnDeadline ? R.beforeDate(formatDate(request.returnDeadline)) : ""}
        {R.writeNumber} <span className="font-mono font-semibold">{request.rmaNumber}</span>{" "}
        {R.parcel}
        {request.returnWarehouseName || request.returnWarehouseAddress ? (
          <span className="mt-1 block">
            {FINAL.returnDestination(request.returnWarehouseName, request.returnWarehouseAddress)}
          </span>
        ) : null}
      </Alert>
    );
  }
  if (request.status === "REJECTED") {
    return (
      <Alert tone="danger" title={R.rejected}>
        {request.rejectionReason ?? meta.help}
      </Alert>
    );
  }
  return meta.help ? (
    <Alert tone="info" title={meta.label}>
      {meta.help}
    </Alert>
  ) : null;
}
