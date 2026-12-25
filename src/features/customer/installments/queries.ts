import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { useMyInstallments } from "@/lib/installments";

import { INSTALLMENTS_PERMISSION } from "./permissions";

/** The BE pages at most 200: one read covers a customer's installments, sorted and filtered here. */
const ALL = { page: 0, size: 200 } as const;

/** The customer's installments as both sides of "Thanh toán" read them: the cover sums what the list shows. */
export function useMyPayments() {
  const signedIn = useSignedIn();
  const permissions = useMyPermissions();
  const holds = useHasPermission(INSTALLMENTS_PERMISSION);
  const allowed = holds && !permissions.isPending;
  const query = useMyInstallments(ALL, signedIn === true && allowed);
  return { query, allowed, denied: !permissions.isPending && !holds };
}
