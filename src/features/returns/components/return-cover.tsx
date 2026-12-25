import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { CoverGoods } from "@/components/storefront/desk/cover-goods";
import { DeskBack, DeskCover, DeskTitle } from "@/components/storefront/desk/desk-page";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/number";
import { refundOutcome, type CustomerReturn } from "@/lib/returns";

import { countText, type ReturnedGoods } from "../goods";
import { returnStanding } from "../progress";
import { CopyButton } from "./copy-button";
import { ReturnParcel, labelText } from "./return-parcel";

/** What the customer can do now: the label to copy, a photo that is missing, the order whose money came back. */
function NextStep({ request, onAddPhoto }: { request: CustomerReturn; onAddPhoto: () => void }) {
  if (request.status === "AWAITING_RETURN") {
    return (
      <CopyButton text={labelText(request)} what="nội dung nhãn">
        Sao chép nội dung nhãn
      </CopyButton>
    );
  }
  if (request.status === "REQUESTED" && !request.evidence?.length) {
    return (
      <button type="button" className={cta({ size: "screen" })} onClick={onAddPhoto}>
        Thêm ảnh
      </button>
    );
  }
  if (refundOutcome(request) === "REFUNDED") {
    return (
      <Link
        href={`${STORE_ROUTES.account.orders.detail(request.orderId)}?tab=payments`}
        className={cta({ size: "screen" })}
      >
        Xem khoản hoàn tiền
      </Link>
    );
  }
  return null;
}

/**
 * The cover of a return: its goods by the name the customer gave them, and in one sentence where it stands. While the
 * goods have to come back, the carton and its label stand beside them instead of the goods alone.
 */
export function ReturnCover({
  request,
  goods,
  onAddPhoto,
}: {
  request: CustomerReturn;
  goods: readonly ReturnedGoods[];
  onAddPhoto: () => void;
}) {
  const [first] = goods;
  const others = goods.length - 1;
  const awaited = request.status === "AWAITING_RETURN";
  const { state, says } = returnStanding(request);
  return (
    <DeskCover
      tone="moss"
      aside={
        awaited ? (
          <ReturnParcel request={request} goods={first} />
        ) : (
          <CoverGoods goods={goods.map(({ said, src }) => ({ said, src }))} />
        )
      }
    >
      <div className="flex min-h-[20rem] flex-col lg:min-h-[23rem] lg:w-[52%] lg:pr-8">
        <DeskBack href={STORE_ROUTES.account.returns.list}>Trả hàng</DeskBack>
        <DeskTitle className="mt-1 break-words">{first?.name ?? request.rmaNumber}</DeskTitle>
        <div className="text-note text-ink-secondary mt-2 flex flex-wrap items-center gap-x-1.5 tabular-nums">
          {others > 0 ? <span>và {formatNumber(others)} mặt hàng khác ·</span> : null}
          <span>Trả {countText(goods)}</span>
          {/* On a phone the order has a line of its own: a dot would hang at the end of the one above. */}
          <span className="inline-flex items-center gap-x-1.5 max-sm:w-full">
            <span aria-hidden="true" className="max-sm:hidden">
              ·
            </span>
            <Link
              href={STORE_ROUTES.account.orders.detail(request.orderId)}
              className="text-ink-primary inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Đơn {request.orderNumber ?? "hàng"}
            </Link>
          </span>
        </div>
        <div role="status" className="mt-auto pt-6">
          <h2 className="text-section font-semibold">{state}</h2>
          {says.map((line, index) => (
            <p
              key={line}
              className={cn(
                "text-read max-w-[36em] text-pretty whitespace-pre-line",
                index === 0 ? "mt-1" : "mt-2",
              )}
            >
              {line}
            </p>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <NextStep request={request} onAddPhoto={onAddPhoto} />
          <Link
            href={STORE_ROUTES.chat.about("ORDER", request.orderId)}
            aria-label={`Nhắn cho chúng tôi về yêu cầu trả hàng ${request.rmaNumber}`}
            className={cta({ size: "screen", look: "outline" })}
          >
            Nhắn cho chúng tôi
          </Link>
        </div>
      </div>
    </DeskCover>
  );
}
