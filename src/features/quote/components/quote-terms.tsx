import { DeskSection } from "@/components/storefront/desk/desk-page";
import { Facts } from "@/components/storefront/desk/paper";
import {
  deliveryAddressLine,
  hasDeliveryAddress,
  QUOTE_ACCEPT_CONFIRMS_ADDRESS,
  QUOTE_ADDRESS_IN_PRICE,
} from "@/lib/domain/quote-delivery-address";
import { formatDate } from "@/lib/format/date";

import { deliveryPlanText, recipientOf } from "../selectors";

import type { Quote, QuoteStatus } from "../types";

/**
 * Where and when the goods would be brought: the day asked for, the deliveries planned and the address the price was made
 * for (VC-8, E-SF4), which accepting the quote confirms.
 */
export function QuoteDelivery({
  quote,
  answering = false,
}: {
  quote: Pick<
    Quote,
    "requestedDeliveryDate" | "plannedDeliveryBatches" | "deliveryProvinceName" | "deliveryAddress"
  >;
  /** The customer may accept the quote now, and the address with it. */
  answering?: boolean;
}) {
  const plan = deliveryPlanText(quote);
  const address = hasDeliveryAddress(quote.deliveryAddress) ? quote.deliveryAddress : null;
  const recipient = address ? recipientOf(address) : "";
  if (!quote.requestedDeliveryDate && !plan && !address) return null;
  return (
    <DeskSection id="quote-delivery-heading" title="Giao hàng">
      <Facts
        size="md"
        facts={[
          quote.requestedDeliveryDate
            ? { name: "Ngày giao yêu cầu", value: formatDate(quote.requestedDeliveryDate) }
            : null,
          plan ? { name: "Kế hoạch", value: plan } : null,
          address
            ? {
                name: "Địa chỉ giao hàng",
                value: recipient || deliveryAddressLine(address),
                note: (
                  <>
                    {recipient ? (
                      <span className="block">{deliveryAddressLine(address)}</span>
                    ) : null}
                    <span className="block">
                      {answering ? QUOTE_ACCEPT_CONFIRMS_ADDRESS : QUOTE_ADDRESS_IN_PRICE}
                    </span>
                  </>
                ),
              }
            : null,
        ]}
      />
    </DeskSection>
  );
}

function Words({ id, title, children }: { id: string; title: string; children: string }) {
  return (
    <DeskSection id={id} title={title}>
      <p className="text-support max-w-[44em] text-pretty whitespace-pre-line">{children}</p>
    </DeskSection>
  );
}

/** Why the quote is not one to answer as it stands: called off, or sent back with what the customer asked to change. */
export function QuoteReasons({
  quote,
  status,
}: {
  quote: Pick<Quote, "customerFeedback" | "cancellationReason">;
  status: QuoteStatus;
}) {
  return (
    <>
      {status === "CANCELLED" && quote.cancellationReason ? (
        <Words id="quote-cancel-heading" title="Lý do hủy">
          {quote.cancellationReason}
        </Words>
      ) : null}
      {quote.customerFeedback ? (
        <Words id="quote-feedback-heading" title="Yêu cầu sửa của Quý khách">
          {quote.customerFeedback}
        </Words>
      ) : null}
    </>
  );
}

export function QuoteTerms({ quote }: { quote: Pick<Quote, "terms"> }) {
  return quote.terms ? (
    <Words id="quote-terms-heading" title="Điều khoản">
      {quote.terms}
    </Words>
  ) : null;
}
