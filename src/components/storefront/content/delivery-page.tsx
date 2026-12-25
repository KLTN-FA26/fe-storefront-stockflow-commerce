import { AddressChange } from "./delivery/address";
import { FailedDelivery } from "./delivery/failed";
import { Release } from "./delivery/release";
import { DeliveryScene } from "./delivery/scene";
import { PageEnding } from "./page-ending";

/** The delivery page: the company's truck comes, leaves the record to be signed, and what holds before and after it. */
export function DeliveryPage() {
  return (
    <div data-ground="ochre" className="bg-bg-surface text-ink-primary">
      <DeliveryScene />
      <Release />
      <AddressChange />
      <FailedDelivery />
      <PageEnding from="delivery" />
    </div>
  );
}
