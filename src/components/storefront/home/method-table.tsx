import { PRINT_METHODS } from "@/content/pages/print-methods";
import { cn } from "@/lib/cn";

import { LANDING_LINKS } from "./data/landing-facts";
import { hasEvery, type PrintFacts } from "./data/print-facts";
import { LandingSection, SectionLead, SectionLink, SectionTitle } from "./section";

const whole = new Intl.NumberFormat("vi-VN");
const day = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});
const th = "text-ink-secondary py-4 pr-6 text-left text-sm font-medium";
const td = "py-[clamp(1rem,2.4svh,1.75rem)] pr-6 align-top text-[1.0625rem] tabular-nums";

/**
 * What each print method is and suits - the words of the methods' own page - and beside them what the system's print
 * configuration has for it (see `print-facts.ts`). Without the configuration the words stand and one line says that
 * the figures are missing. The minimum quantity and the print days appear only when every method declares one.
 */
export function MethodTable({ facts }: { facts: PrintFacts | null }) {
  const known = facts?.methods ?? [];
  const rows = known.length > 0 ? known : null;
  const methods = rows ?? PRINT_METHODS.methods;
  const withQuantity = hasEvery(known, "minQuantity");
  const withDays = hasEvery(known, "leadTimeDays");
  const lead = !rows
    ? "Số màu, số lượng và thời gian in của từng cách hiện chưa tải được. Báo giá ghi đủ các số đó cho đơn của bạn."
    : facts && (withQuantity || withDays)
      ? `Số lượng và số ngày là mức đang cấu hình cho từng cách in, cập nhật ngày ${day.format(new Date(facts.asOf))}. Con số của đơn hàng nằm trong báo giá.`
      : "Số lượng tối thiểu và thời gian in của đơn hàng nằm trong báo giá.";
  return (
    <LandingSection labelledBy="methods-title">
      <div className="grid grid-cols-12 gap-x-6">
        <div className="col-span-4">
          <SectionTitle id="methods-title">Chọn cách in theo số màu và nét của mẫu</SectionTitle>
          <SectionLead className="mt-5">{lead}</SectionLead>
          <SectionLink href={LANDING_LINKS.printMethods} className="mt-6">
            Xem chi tiết từng cách in
          </SectionLink>
        </div>
        <div className="col-span-8">
          <table className="w-full border-collapse">
            <caption className="sr-only">Các cách in và mẫu hợp với từng cách</caption>
            <thead>
              <tr className="border-border-default border-b">
                <th scope="col" className={th}>
                  Cách in
                </th>
                <th scope="col" className={th}>
                  Hợp với
                </th>
                {rows ? (
                  <>
                    <th scope="col" className={th}>
                      Số màu tối đa
                    </th>
                    <th scope="col" className={th}>
                      Mực trắng
                    </th>
                  </>
                ) : null}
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
              {methods.map(({ code, name }) => {
                const words = PRINT_METHODS.methods.find((method) => method.code === code);
                const row = rows?.find((each) => each.code === code);
                return (
                  <tr key={code} className="border-border-default border-b last:border-b-0">
                    <th scope="row" className={cn(td, "text-left font-normal")}>
                      <span className="block text-xl font-semibold">{name}</span>
                      {/* Beside the figures there is no room to say how it prints; its page does. */}
                      {words && !row ? (
                        <span className="text-ink-secondary mt-1 block max-w-[24rem] text-base leading-6 text-pretty">
                          {words.how}
                        </span>
                      ) : null}
                    </th>
                    <td className={td}>{words?.suits}</td>
                    {row ? (
                      <>
                        <td className={td}>{row.maxColours}</td>
                        <td className={td}>{row.whiteInk ? "Có" : "Không"}</td>
                        {withQuantity ? (
                          <td className={td}>{whole.format(row.minQuantity ?? 0)} cái</td>
                        ) : null}
                        {withDays ? <td className={td}>{row.leadTimeDays} ngày làm việc</td> : null}
                      </>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </LandingSection>
  );
}
