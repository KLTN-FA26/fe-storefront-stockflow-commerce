import { LANDING_LINKS } from "./data/landing-facts";
import { hasEvery, IMAGE_KIND_LABEL, printMethodRows, type PrintTerms } from "./data/print-facts";
import { LandingSection, SectionLead, SectionLink, SectionTitle } from "./section";

const decimal = new Intl.NumberFormat("vi-VN", { minimumFractionDigits: 2 });
const whole = new Intl.NumberFormat("vi-VN");
const day = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});
const th = "text-ink-secondary px-5 py-4 text-left text-sm font-medium";
const td = "px-5 py-5 text-[1.0625rem] tabular-nums";

/**
 * Section 5: what each print method can print. The minimum quantity and the print days are configuration; their
 * columns appear only when `terms` carries a figure for every method (see `print-facts.ts`).
 */
export function MethodTable({ terms }: { terms: PrintTerms | null }) {
  const rows = printMethodRows(terms);
  const withQuantity = hasEvery(rows, "minQuantity");
  const withDays = hasEvery(rows, "leadTimeDays");
  return (
    <LandingSection labelledBy="methods-title" className="bg-bg-subtle">
      <div className="grid grid-cols-12 gap-x-6">
        <div className="col-span-4">
          <SectionTitle id="methods-title">Chọn cách in theo số màu và nét của mẫu</SectionTitle>
          <SectionLead className="mt-6">
            {terms && (withQuantity || withDays)
              ? `Số lượng và số ngày là mức đang cấu hình cho từng cách in, cập nhật ngày ${day.format(new Date(terms.asOf))}. Con số của đơn hàng nằm trong báo giá.`
              : "Số lượng tối thiểu và thời gian in của đơn hàng nằm trong báo giá."}
          </SectionLead>
          <SectionLink href={LANDING_LINKS.printMethods} className="mt-8">
            Xem chi tiết từng cách in
          </SectionLink>
        </div>
        <div className="col-span-8">
          <table className="bg-bg-surface w-full border-collapse overflow-hidden rounded-[var(--r-md)]">
            <caption className="sr-only">Bốn cách in và giới hạn của từng cách</caption>
            <thead>
              <tr className="border-border-default border-b">
                <th scope="col" className={th}>
                  Cách in
                </th>
                <th scope="col" className={th}>
                  Số màu tối đa
                </th>
                <th scope="col" className={th}>
                  Kiểu hình in
                </th>
                <th scope="col" className={th}>
                  Nét mảnh nhất
                </th>
                <th scope="col" className={th}>
                  Chữ nhỏ nhất
                </th>
                {withQuantity ? (
                  <th scope="col" className={th}>
                    Số lượng thường từ
                  </th>
                ) : null}
                {withDays ? (
                  <th scope="col" className={th}>
                    Thời gian in
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.code}
                  className="border-border-default hover:bg-bg-muted border-b transition-colors last:border-b-0"
                >
                  <th
                    scope="row"
                    className="font-display px-5 py-5 text-left text-xl font-semibold"
                  >
                    {row.name}
                  </th>
                  <td className={td}>{row.maxColours}</td>
                  <td className={td}>{IMAGE_KIND_LABEL[row.imageKind]}</td>
                  <td className={td}>{decimal.format(row.minLineMm)} mm</td>
                  <td className={td}>{row.minTextPt} pt</td>
                  {withQuantity ? (
                    <td className={td}>{whole.format(row.minQuantity ?? 0)} cái</td>
                  ) : null}
                  {withDays ? <td className={td}>{row.leadTimeDays} ngày làm việc</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </LandingSection>
  );
}
