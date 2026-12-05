import { Suspense } from "react";
import { InvoicesScreen } from "@/features/customer/documents/invoices-screen";

export default function Page() {
  return (
    <Suspense>
      <InvoicesScreen />
    </Suspense>
  );
}
