import { LANDING_LINKS } from "./data/landing-facts";
import { hasEvery, type PrintFacts } from "./data/print-facts";
import { LandingSection, SectionLead, SectionLink, SectionPlate, SectionTitle } from "./section";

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
 * Section 5: what each print method can print, as the system's print configuration has it (see `print-facts.ts`).
 * Without the configuration there is no table: the section keeps its title and the link to the methods' own page.
 * The minimum quantity and the print days appear only when every method declares one.
 */
export function MethodTable({ facts }: { facts: PrintFacts | null }) {
  const rows = facts?.methods ?? [];
  const withQuantity = hasEvery(rows, "minQuantity");
  const withDays = hasEvery(rows, "leadTimeDays");
  const lead =
    facts && (withQuantity || withDays)
      ? `Số lượng và số ngày là mức đang cấu hình cho từng cách in, cập nhật ngày ${day.format(new Date(facts.asOf))}. Con số của đơn hàng nằm trong báo giá.`
      : "Số lượng tối thiểu và thời gian in của đơn hàng nằm trong báo giá.";
  return (
    <LandingSection
      labelledBy="methods-title"
      className="bg-bg-subtle"
      plate={
        // The flexo press: paper printed flat, from roll to roll (shot S2 of QUY-TRINH-THAT.md).
        <SectionPlate
          src="/landing/real/s2-flexo-press.webp"
          position="50% 45%"
          tall={rows.length === 0}
        >
          <div className="max-w-[40rem]">
            <SectionTitle id="methods-title">Chọn cách in theo số màu và nét của mẫu</SectionTitle>
            {rows.length === 0 ? (
              <>
                <SectionLead className="mt-4 text-white/80">{lead}</SectionLead>
                <SectionLink href={LANDING_LINKS.printMethods} className="mt-5 text-white">
                  Xem chi tiết từng cách in
                </SectionLink>
              </>
            ) : null}
          </div>
        </SectionPlate>
      }
    >
      {rows.length > 0 ? (
        <div className="grid grid-cols-12 gap-x-6">
          <div className="col-span-4">
            <SectionLead>{lead}</SectionLead>
            <SectionLink href={LANDING_LINKS.printMethods} className="mt-8">
              Xem chi tiết từng cách in
            </SectionLink>
          </div>
          <div className="col-span-8">
            <table className="bg-bg-surface w-full border-collapse overflow-hidden rounded-[var(--r-md)]">
              <caption className="sr-only">Các cách in và giới hạn của từng cách</caption>
              <thead>
                <tr className="border-border-default border-b">
                  <th scope="col" className={th}>
                    Cách in
                  </th>
                  <th scope="col" className={th}>
                    Số màu tối đa
                  </th>
                  <th scope="col" className={th}>
                    Mực trắng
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
                    <td className={td}>{row.whiteInk ? "Có" : "Không"}</td>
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
      ) : null}
    </LandingSection>
  );
}
