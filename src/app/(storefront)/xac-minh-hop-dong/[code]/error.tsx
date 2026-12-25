"use client";

import { VerificationFailed } from "@/features/order/components/contract-verification-screen";

export default function VerificationErrorPage({ retry }: { retry: () => void }) {
  return <VerificationFailed onRetry={retry} />;
}
