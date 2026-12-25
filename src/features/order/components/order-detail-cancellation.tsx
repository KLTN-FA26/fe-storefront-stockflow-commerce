import { formatMoney } from "@/lib/format/money";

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
  const plan = state.installments.data;
  // What came in and is still being checked is with us as well.
  const received = (plan?.installments ?? []).reduce(
    (sum, { receivedUnderReview }) => sum + (receivedUnderReview ?? 0),
    plan?.paid ?? 0,
  );
  return (
    <CancellationDialog
      mode={dialog}
      order={order}
      received={received > 0 ? formatMoney(received, order.currency) : null}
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
