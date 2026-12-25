"use client";

import { STORE_ROUTES } from "@/constants";
import { DocketPapers, type DocketSheet } from "@/components/storefront/desk/docket";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { useMyOrderEInvoices } from "@/lib/einvoices";
import { useMyOrderInstallments } from "@/lib/installments";
import { DEAL_STEPS } from "@/lib/domain/deal-steps";

import { useMyOrderContract } from "../contract-queries";
import { orderSheets } from "../order-steps";
import { useOrder } from "../queries";

/** The pocket before the order has been read: its sheets by name, nothing said of them yet. */
const BLANK: readonly DocketSheet[] = DEAL_STEPS.map((id) => ({
  id,
  state: id === "quote" ? "done" : "next",
  fact: "",
}));

/**
 * The papers of an order on the page of the quote it came of: the same pocket as on the order's own page, where every
 * other sheet is the way to that sheet of the order.
 */
export function OrderPapers({ orderId }: { orderId: string }) {
  const { data: order } = useOrder(orderId);
  const contract = useMyOrderContract(orderId);
  const installments = useMyOrderInstallments(orderId);
  const invoices = useMyOrderEInvoices(orderId, useHasPermission("einvoices:READ"));
  const sheets: readonly DocketSheet[] = order
    ? orderSheets(order, {
        contract: contract.data,
        installments: installments.data,
        invoices: invoices.data,
      })
    : BLANK;
  return (
    <DocketPapers
      open="quote"
      sheets={sheets.map((sheet) => ({
        ...sheet,
        href: `${STORE_ROUTES.account.orders.detail(orderId)}?tab=${sheet.id}`,
      }))}
    />
  );
}
