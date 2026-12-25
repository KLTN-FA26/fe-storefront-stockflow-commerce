import { Suspense } from "react";

import { InvoicesScreen } from "@/features/customer/documents/invoices-screen";
import { InvoicesSkeleton } from "@/features/customer/documents/invoices-skeleton";

export default function InvoicesPage() {
  return (
    <Suspense fallback={<InvoicesSkeleton />}>
      <InvoicesScreen />
    </Suspense>
  );
}
