import { describeCancelError } from "../errors";

import { CancellationDialog } from "./cancellation-dialog";
import { useOrderDetailScreen } from "./use-order-detail-screen";

import type { Order } from "../types";

export function OrderDetailCancellation({
  state,
  order,
}: {
  state: ReturnType<typeof useOrderDetailScreen>;
  order: Order;
}) {
  const { dialog, setDialog, cancel } = state;
  return (
    <CancellationDialog
      mode={dialog}
      orderStatus={order.status}
      holdReason={order.holdReasonPublic}
      onOpenChange={(open) => !open && setDialog(null)}
      pending={cancel.isPending}
      error={cancel.error ? describeCancelError(cancel.error) : undefined}
      onSubmit={(values) =>
        cancel.mutate(
          { orderId: order.orderId, reasonCode: values.reasonCode, note: values.note },
          {
            onSuccess: () => setDialog(null),
            // Already asked: the page now shows the request as waiting, so the dialog is done.
            onError: (error) => {
              if (error.code === "ORDER_CANCELLATION_REQUEST_PENDING") setDialog(null);
            },
          },
        )
      }
    />
  );
}
