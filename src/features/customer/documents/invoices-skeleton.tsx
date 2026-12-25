import { MoneyFrame } from "../installments/components/money-frame";
import { OrderGroupsSkeleton } from "../shared/order-group";
import { InvoicePaper } from "./invoice-paper";

/** The invoices before the page's code has read the address. */
export function InvoicesSkeleton() {
  return (
    <MoneyFrame aside={<InvoicePaper />}>
      <div className="@container">
        <OrderGroupsSkeleton label="Đang tải hóa đơn" />
      </div>
    </MoneyFrame>
  );
}
