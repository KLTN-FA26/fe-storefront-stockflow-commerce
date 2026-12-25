import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import type { PaymentsTotals } from "./filters";

const installments = (count: number) => `${formatNumber(count)} đợt`;

/** What the cover says under the amount due: how much of it is late, what goods wait for, the nearest day. */
export function dueWords(totals: PaymentsTotals, money: (amount: number) => string): string | null {
  const { dueNow, overdue, overdueCredit, holding, later, nextDay } = totals;
  if (dueNow.count === 0) {
    return later.count > 0
      ? `Còn ${installments(later.count)} chưa đến hạn, tổng ${money(later.amount)}.`
      : null;
  }
  // The company page counts only what is owed on credit: where the two sums differ, both are said.
  const partCredit = overdueCredit.count > 0 && overdueCredit.amount < overdue.amount;
  const words = [
    overdue.count === 0
      ? null
      : overdue.count < dueNow.count || partCredit
        ? `${money(overdue.amount)} đã quá hạn${partCredit ? `, gồm ${money(overdueCredit.amount)} trong công nợ` : ""}.`
        : overdue.count === 1
          ? "Đợt này đã quá hạn."
          : `Cả ${installments(overdue.count)} đã quá hạn.`,
    overdueCredit.count > 0 ? "Hợp đồng mới được gửi sau khi khoản này được thanh toán." : null,
    holding.count > 0 ? `${installments(holding.count)} cần trả để chúng tôi giao hàng.` : null,
    nextDay ? `Hạn gần nhất ${formatDate(nextDay)}.` : null,
  ];
  return words.filter(Boolean).join(" ") || null;
}
