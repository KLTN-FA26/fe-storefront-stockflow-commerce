import { APP_ROUTES, STORE_ROUTES } from "@/constants";

/**
 * Where "Yêu cầu báo giá" leads. A business that is not a customer has no account and a quote is drawn up only for
 * a customer, so a visitor goes to the account request; a signed-in customer asks a quote from a design project.
 * Until the browser knows (`undefined`) the visitor's target stands, so the label never changes and nobody is sent
 * to the login page.
 */
export function quoteTarget(signedIn: boolean | undefined): string {
  return signedIn ? STORE_ROUTES.design.projects : APP_ROUTES.openAccount;
}
