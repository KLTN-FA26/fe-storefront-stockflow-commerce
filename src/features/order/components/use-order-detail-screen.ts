"use client";

import { useState } from "react";

import { useMediaQuery } from "@/hooks/use-media-query";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { useMyOrderEInvoices } from "@/lib/einvoices";
import { useMyOrderInstallments } from "@/lib/installments";

import { useMyOrderContract, useReturnWindowDays } from "../contract-queries";
import { useLivePayment } from "../live-payment";
import { useCancelMyOrder } from "../mutations";
import { useKnownCancellationRequest, useOrder } from "../queries";
import { RETURN_CREATE_PERMISSION } from "../return-form";
import { isValidOrderId } from "../schemas";
import { nextPayable } from "../selectors";

export function useOrderDetailScreen(rawOrderId: string) {
  // The BE serialises UUIDs lower-case; keying the query on the same spelling keeps the
  // post-cancel invalidation (keyed by order.orderId) hitting this query for a pasted upper-case URL.
  const orderId = rawOrderId.toLowerCase();
  const [dialog, setDialog] = useState<"cancel" | "request" | null>(null);
  // Installments whose transfer details are open; null = the payment card's default (due now).
  const [opened, setOpened] = useState<ReadonlySet<string> | null>(null);
  const desktop = useMediaQuery("(min-width: 64rem)");
  const { data: order, isPending, isPaused, isFetching, error, refetch } = useOrder(orderId);
  // Shared with the payment and contract cards (same query keys): one request each.
  const installments = useMyOrderInstallments(orderId, isValidOrderId(orderId));
  const contract = useMyOrderContract(orderId);
  const permissions = useMyPermissions();
  const canReadInvoices = useHasPermission("einvoices:READ") && !permissions.isPending;
  // Same key and permission gate as OrderInvoicesCard: shares its existing request.
  const invoices = useMyOrderEInvoices(orderId, canReadInvoices);
  const cancel = useCancelMyOrder();
  const known = useKnownCancellationRequest(orderId);
  const mayCancel = useHasPermission("sales-orders:UPDATE");
  const mayReturn = useHasPermission(RETURN_CREATE_PERMISSION);
  const returnWindow = useReturnWindowDays(orderId);
  // A transfer just made is recorded by the bank feed in seconds: while money is due, the page asks
  // again so the order moves on without a reload, and says when the money arrived.
  useLivePayment(
    orderId,
    isValidOrderId(orderId) &&
      (nextPayable(installments.data) !== null || order?.status === "PENDING_PAYMENT"),
    installments.data?.installments,
  );

  return {
    orderId,
    dialog,
    setDialog,
    opened,
    setOpened,
    desktop,
    order,
    isPending,
    isPaused,
    isFetching,
    error,
    refetch,
    installments,
    contract,
    invoices,
    canReadInvoices,
    cancel,
    known,
    mayCancel,
    mayReturn,
    returnWindow,
  };
}
