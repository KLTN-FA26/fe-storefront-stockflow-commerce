"use client";

import { ReorderScreen } from "@/features/order";
import { ReorderProjectQuote } from "@/features/product-design";

/**
 * The order feature reads the old order; the design feature's quote form sends each project's request. A render prop
 * cannot cross from a Server Component, so this small client module composes the two.
 */
export function ReorderPage({ orderId }: { orderId: string }) {
  return (
    <ReorderScreen
      orderId={orderId}
      renderProjectAction={(action) => (
        <ReorderProjectQuote
          projectId={action.project.projectId}
          current={action.current}
          onSent={action.onSent}
          prefill={{
            lines: action.lines,
            deliveryAddressId: action.deliveryAddressId,
            desiredBatchCount: action.desiredBatchCount,
          }}
        />
      )}
    />
  );
}
