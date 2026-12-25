import { PAYMENT } from "@/content/pages/payment";

import { PageInk } from "../home/page-ink";
import { Opening, openingTitle } from "./opening";
import { PageEnding } from "./page-ending";
import { PaymentRules } from "./payment/payment-rules";
import { PaymentSlip } from "./payment/payment-slip";
import { Reminders } from "./payment/reminders";
import { SlipPrint } from "./payment/slip-print";
import { TransferForm } from "./payment/transfer-form";
import { Unbroken } from "./unbroken";

/**
 * The payment page: one slip for the whole order, torn off part by part; then, each on a window of its own, what is
 * written in the transfer and when a reminder comes; then the rules that are only read.
 */
export function PaymentPage() {
  const { key, summary, title } = PAYMENT;
  return (
    <PageInk of="payment">
      <div data-ground="coffee" className="bg-bg-surface text-ink-primary">
        <Opening
          id={key.id}
          tone="kraft"
          className="flex flex-col justify-between pt-[calc(1.7*var(--u))] pb-[calc(2.4*var(--u))]"
        >
          <div className="flex items-end gap-x-[calc(1.9*var(--u))]">
            <h1 className={`${openingTitle} w-[calc(25.5*var(--u))] whitespace-nowrap`}>{title}</h1>
            <p className="text-lead max-w-[calc(44*var(--u))] pb-[0.6rem] text-pretty">
              <Unbroken text={summary} />
            </p>
          </div>
          <PaymentSlip
            prints={[
              <SlipPrint key="1" part={0} />,
              <SlipPrint key="2" part={1} />,
              <SlipPrint key="3" part={2} />,
            ]}
          />
        </Opening>
        <TransferForm />
        <Reminders />
        <PaymentRules />
        <PageEnding from="payment" />
      </div>
    </PageInk>
  );
}
