import { AfterCancel } from "./cancel/after-cancel";
import { FeeBars } from "./cancel/fee-bars";
import { Request } from "./cancel/request";
import { Stages } from "./cancel/stages";
import { PageEnding } from "./page-ending";

/** The cancellation page: how far the ink has run over an order decides what stopping it costs. */
export function CancellationPage() {
  return (
    <div data-ground="coffee" className="bg-bg-surface text-ink-primary">
      <Stages />
      <Request />
      <FeeBars />
      <AfterCancel />
      <PageEnding from="cancellation" />
    </div>
  );
}
