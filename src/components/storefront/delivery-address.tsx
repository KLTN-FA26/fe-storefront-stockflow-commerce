import { MapPin } from "lucide-react";

import { cn } from "@/lib/cn";
import {
  deliveryAddressLine,
  QUOTE_ACCEPT_CONFIRMS_ADDRESS,
  QUOTE_DELIVERY_ADDRESS_LABEL,
  type QuoteDeliveryAddress,
} from "@/lib/domain/quote-delivery-address";
import { formatPhone } from "@/lib/format/phone";

type ShownAddress = Pick<
  QuoteDeliveryAddress,
  "recipientName" | "phone" | "line1" | "line2" | "wardName" | "provinceName"
>;

/**
 * Who receives the goods, their phone and where: the order page's delivery block, as one piece. A part
 * the snapshot lacks is left out rather than shown empty.
 */
export function DeliveryAddress({
  address,
  className,
}: {
  address: ShownAddress;
  className?: string | undefined;
}) {
  const recipient = address.recipientName?.trim();
  const phone = address.phone?.trim();
  const line = deliveryAddressLine(address);
  return (
    <div className={cn("flex gap-3", className)}>
      <MapPin aria-hidden className="text-ink-tertiary mt-0.5 size-5 shrink-0" />
      <address className="text-sm not-italic">
        {recipient ? <span className="text-ink-primary font-semibold">{recipient}</span> : null}
        {phone ? (
          <span className="text-ink-secondary tabular-nums">
            {recipient ? " · " : null}
            {formatPhone(phone)}
          </span>
        ) : null}
        {line ? <span className="text-ink-secondary block">{line}</span> : null}
      </address>
    </div>
  );
}

/**
 * The quote's delivery address, where the customer accepts it (VC-8): accepting confirms delivery there, and
 * the price already includes it (owner 18/12).
 */
export function AcceptDeliveryAddress({ address }: { address: ShownAddress }) {
  return (
    <section
      aria-label={QUOTE_DELIVERY_ADDRESS_LABEL}
      className="bg-bg-subtle border-border-default space-y-2 rounded-[var(--r-md)] border p-3"
    >
      <h3 className="text-ink-primary text-sm font-semibold">{QUOTE_DELIVERY_ADDRESS_LABEL}</h3>
      <DeliveryAddress address={address} />
      <p className="text-ink-secondary text-sm">{QUOTE_ACCEPT_CONFIRMS_ADDRESS}</p>
    </section>
  );
}
