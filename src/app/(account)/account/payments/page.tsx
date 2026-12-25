import { Suspense } from "react";

import { PaymentsScreen } from "@/features/customer/installments";
import { PaymentsSkeleton } from "@/features/customer/installments/components/payments-skeleton";

export default function PaymentsPage() {
  return (
    // nuqs reads search params (the filter): Suspense keeps the rest of the route static.
    <Suspense fallback={<PaymentsSkeleton />}>
      <PaymentsScreen />
    </Suspense>
  );
}
