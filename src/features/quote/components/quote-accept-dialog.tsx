"use client";

import { Notice } from "@/components/storefront/desk/notice";
import { DialogFacts } from "@/components/storefront/desk/dialog-facts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deliveryAddressLine, hasDeliveryAddress } from "@/lib/domain/quote-delivery-address";
import { formatMoney } from "@/lib/format/money";

import { goodsOfQuote, recipientOf, shownTotals } from "../selectors";
import type { Quote } from "../types";

/** What accepting commits to, and what it does not (SF-UX-20): nothing is paid at this step. */
const ACCEPT_NOTHING_PAID =
  "Quý khách chưa phải thanh toán ở bước này; lịch thanh toán nằm trong hợp đồng.";

/** What accepting does when nothing says otherwise: a supplementary quote amends an order that already runs. */
const ACCEPT_STANDARD_EFFECT =
  "Sau khi Quý khách chấp nhận, chúng tôi lập đơn và gửi hợp đồng để ký.";

/**
 * The last look before a quote is accepted (14 §4.1 step 4): how much of what, where it goes, what it comes to. A refusal
 * is said here, over the button that met it.
 */
export function QuoteAcceptDialog({
  quote,
  open,
  onOpenChange,
  acceptEffect = ACCEPT_STANDARD_EFFECT,
  pending,
  error,
  onAccept,
}: {
  quote: Quote;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** What accepting does, for a supplementary quote: it amends its order (flow audit §6.4). */
  acceptEffect?: string | undefined;
  pending: boolean;
  error: string | undefined;
  onAccept: () => void;
}) {
  const total = shownTotals(quote)?.total;
  const address = hasDeliveryAddress(quote.deliveryAddress) ? quote.deliveryAddress : null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Chấp nhận báo giá {quote.quoteNumber}?</DialogTitle>
          <DialogDescription>
            {acceptEffect} {ACCEPT_NOTHING_PAID}
          </DialogDescription>
        </DialogHeader>
        <DialogFacts
          facts={[
            { name: "Số lượng", value: goodsOfQuote(quote) },
            address
              ? {
                  name: "Giao tới",
                  value: (
                    <>
                      {recipientOf(address)}
                      <span className="block font-normal">{deliveryAddressLine(address)}</span>
                    </>
                  ),
                }
              : null,
            { name: "Tổng có thuế GTGT", value: total == null ? "—" : formatMoney(total) },
          ]}
        />
        {error ? (
          <Notice urgent title="Chưa chấp nhận được báo giá">
            {error}
          </Notice>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => onOpenChange(false)}
          >
            Quay lại
          </Button>
          <Button type="button" disabled={pending} onClick={onAccept}>
            {pending ? "Đang gửi…" : "Chấp nhận"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
