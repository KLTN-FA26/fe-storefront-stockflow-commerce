"use client";

import { ReturnDetailError } from "@/features/returns";

export default function ReturnDetailFailed({ error, retry }: { error: Error; retry: () => void }) {
  return <ReturnDetailError error={error} onRetry={retry} retrying={false} />;
}
