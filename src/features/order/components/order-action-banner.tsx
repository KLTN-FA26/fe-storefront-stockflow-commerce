"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";

import { payLabel, type OrderNextStep } from "../next-step";

const ACTION = cta({ size: "screen" });

/** The next step of an order as the one solid button of its cover; a payment with its amount above it. */
export function OrderActionBanner({
  step,
  orderId,
  onContract,
  onShipping,
  onPay,
  onChoose,
}: {
  step: OrderNextStep;
  orderId: string;
  onContract: () => void;
  onShipping: () => void;
  onPay: (installmentId: string) => void;
  onChoose: (payableId: string) => void;
}) {
  const press = (label: string, onClick: () => void) => (
    <button type="button" className={ACTION} onClick={onClick}>
      {label}
    </button>
  );
  const go = (label: string, href: string) => (
    <Link href={href} className={ACTION}>
      {label}
    </Link>
  );
  const button = () => {
    switch (step.kind) {
      case "supplement":
        return go("Xem báo giá bổ sung", STORE_ROUTES.account.quotes.detail(step.quoteId));
      case "sign":
        return press("Xem và ký hợp đồng", onContract);
      case "extend":
        return go("Nhắn để gia hạn ký", STORE_ROUTES.chat.about("ORDER", orderId));
      case "pay":
        return press("Chuyển khoản", () => onPay(step.installment.installmentId));
      case "answer":
        return go(
          "Nhắn cách xử lý",
          STORE_ROUTES.chat.aboutDelivery(orderId, step.delivery, step.day),
        );
      case "sendBack":
        return go("Xem cách gửi hàng về", STORE_ROUTES.account.returns.detail(step.request.id));
      case "choose":
        return press("Chọn cách nhận lại tiền", () => onChoose(step.payableId));
      case "follow":
        return press("Xem giao hàng", onShipping);
    }
  };
  return (
    <section aria-label="Việc tiếp theo" className="contents">
      {step.kind === "pay" ? (
        <p className="text-support basis-full font-semibold tabular-nums">
          {payLabel(step.installment)}
        </p>
      ) : null}
      {button()}
    </section>
  );
}
