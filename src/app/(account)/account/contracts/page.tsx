import { Suspense } from "react";
import { ContractsScreen } from "@/features/customer/documents/contracts-screen";

export default function Page() {
  return (
    <Suspense>
      <ContractsScreen />
    </Suspense>
  );
}
