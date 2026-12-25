import { APP_ROUTES, STORE_ROUTES } from "@/constants";

/** Names the product in the account request's address (`productAnchor`), so that it is asked about there already. */
export const PRODUCT_PARAM = "san-pham";

/**
 * Where "Yêu cầu báo giá" leads. A business that is not a customer has no account and a quote is drawn up only for
 * a customer, so a visitor goes to the account request; a signed-in customer asks a quote from a design project.
 * Until the browser knows (`undefined`) the visitor's target stands, so the label never changes and nobody is sent
 * to the login page.
 */
export function quoteTarget(signedIn: boolean | undefined, product?: string): string {
  if (signedIn) return STORE_ROUTES.design.projects;
  return product ? `${APP_ROUTES.openAccount}?${PRODUCT_PARAM}=${product}` : APP_ROUTES.openAccount;
}
