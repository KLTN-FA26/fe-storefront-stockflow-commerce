"use client";

import { useEffect, useState } from "react";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { useMyOrderEInvoices } from "@/lib/einvoices";
import { useMyOrderInstallments } from "@/lib/installments";
import { useMyOrderRefund } from "@/lib/refunds";

import { useMyOrderContract, useReturnWindowDays } from "../contract-queries";
import { useLivePayment } from "../live-payment";
import { useCancelMyOrder } from "../mutations";
import { useKnownCancellationRequest, useOrder } from "../queries";
import { endedShort } from "../refund-words";
import { RETURN_CREATE_PERMISSION } from "../return-form";
import { isValidOrderId } from "../schemas";
import { nextPayable } from "../selectors";
import { REFUNDS_PERMISSION } from "./order-refund-card";
import { useReturnsOfOrder } from "./order-returns-card";

export function useOrderDetailScreen(rawOrderId: string) {
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral([
      // The sheet the order stands at; also where links to the former tab of this name lead.
      "overview",
      "quote",
      "contract",
      "payments",
      "production",
      "shipping",
      "invoices",
      "history",
    ] as const).withDefault("overview"),
  );
  // Preserve existing chat and notification anchors while moving documents into tabs.
  useEffect(() => {
    const followAnchor = () => {
      const hash = window.location.hash;
      const target =
        hash === "#hop-dong"
          ? "contract"
          : hash.startsWith("#einvoice-") || hash === "#order-invoices-heading"
            ? "invoices"
            : hash === "#order-payment-heading"
              ? "payments"
              : null;
      if (!target) return;
      // Drop the anchor once followed, so a reload keeps the tab the customer moved to since.
      void setTab(target).then(() =>
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname + window.location.search,
        ),
      );
    };
    followAnchor();
    window.addEventListener("hashchange", followAnchor);
    return () => window.removeEventListener("hashchange", followAnchor);
  }, [setTab]);
  // The BE serialises UUIDs lower-case; keying the query on the same spelling keeps the
  // post-cancel invalidation (keyed by order.orderId) hitting this query for a pasted upper-case URL.
  const orderId = rawOrderId.toLowerCase();
  const [dialog, setDialog] = useState<"cancel" | "request" | null>(null);
  // Installments whose transfer details are open; null = the payment card's default (due now).
  const [opened, setOpened] = useState<ReadonlySet<string> | null>(null);
  const { data: order, isPending, isPaused, isFetching, error, refetch } = useOrder(orderId);
  // Shared with the payment and contract cards (same query keys): one request each.
  const installments = useMyOrderInstallments(orderId, isValidOrderId(orderId));
  const contract = useMyOrderContract(orderId);
  const permissions = useMyPermissions();
  const canReadInvoices = useHasPermission("einvoices:READ") && !permissions.isPending;
  // Same key and permission gate as OrderInvoicesCard: shares its existing request.
  const invoices = useMyOrderEInvoices(orderId, canReadInvoices);
  // Same key and permission gate as OrderRefundCard, which leads the payments' sheet of an order that ended short.
  const canReadRefund = useHasPermission(REFUNDS_PERMISSION) && !permissions.isPending;
  const refund = useMyOrderRefund(orderId, canReadRefund && !!order && endedShort(order));
  const returns = useReturnsOfOrder(order);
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
    tab,
    setTab,
    orderId,
    dialog,
    setDialog,
    opened,
    setOpened,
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
    refund,
    returns,
    cancel,
    known,
    mayCancel,
    mayReturn,
    returnWindow,
  };
}
