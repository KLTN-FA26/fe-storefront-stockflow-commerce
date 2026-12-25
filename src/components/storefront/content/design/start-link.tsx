import { APP_ROUTES, STORE_ROUTES } from "@/constants";
import { DESIGN_GUIDE } from "@/content/pages/design-guide";

import { cta } from "../../cta";
import { IntentLink } from "../../intent-link";
import { CustomerOnly, VisitorOnly } from "../../shell/session-view";

const { visitor, customer } = DESIGN_GUIDE.start;

/** The way to the design tool; somebody who has no account yet opens one first. */
export function StartLink() {
  return (
    <>
      <VisitorOnly>
        <IntentLink href={APP_ROUTES.openAccount} className={cta({ size: "screen" })}>
          {visitor}
        </IntentLink>
      </VisitorOnly>
      <CustomerOnly>
        <IntentLink href={STORE_ROUTES.design.new} className={cta({ size: "screen" })}>
          {customer}
        </IntentLink>
      </CustomerOnly>
    </>
  );
}
