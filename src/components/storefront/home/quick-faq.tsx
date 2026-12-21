import { LANDING_FACTS, LANDING_LINKS } from "./data/landing-facts";
import {
  hasEvery,
  printMethodRows,
  type PrintMethodRow,
  type PrintTerms,
} from "./data/print-facts";
import { LandingSection, SectionLink, SectionTitle } from "./section";

const whole = new Intl.NumberFormat("vi-VN");
const F = LANDING_FACTS;

const figure = (
  rows: readonly PrintMethodRow[],
  code: PrintMethodRow["code"],
  key: "minQuantity" | "leadTimeDays",
) => rows.find((row) => row.code === code)?.[key] ?? 0;

/**
 * The quick questions. The two about minimum quantity and print days state configured figures, so they are asked only
 * when the print terms are known (see `print-facts.ts`).
 */
export function faqItems(terms: PrintTerms | null): { question: string; answer: string }[] {
  const rows = printMethodRows(terms);
  const items: { question: string; answer: string }[] = [];
  if (hasEvery(rows, "minQuantity")) {
    items.push({
      question: "Đặt ít nhất bao nhiêu?",
      answer: `Tuỳ cách in. In lụa thường từ ${whole.format(figure(rows, "SCREEN", "minQuantity"))} cái, flexo từ ${whole.format(figure(rows, "FLEXO", "minQuantity"))} cái, offset từ ${whole.format(figure(rows, "OFFSET", "minQuantity"))} cái, offset khô từ ${whole.format(figure(rows, "DRY_OFFSET", "minQuantity"))} cái. Hàng bán theo thùng nên số lượng được làm tròn theo thùng.`,
    });
  }
  if (hasEvery(rows, "leadTimeDays")) {
    items.push({
      question: "In mất bao lâu?",
      answer: `Riêng khâu in: in lụa khoảng ${figure(rows, "SCREEN", "leadTimeDays")} ngày làm việc, flexo ${figure(rows, "FLEXO", "leadTimeDays")} ngày, offset ${figure(rows, "OFFSET", "leadTimeDays")} ngày, offset khô ${figure(rows, "DRY_OFFSET", "leadTimeDays")} ngày. Ngày giao của từng đợt được ghi trong hợp đồng.`,
    });
  }
  items.push(
    {
      question: "Tôi cần gửi tệp gì?",
      answer: `Ảnh PNG, JPEG hoặc WebP từ ${F.imageMinDpi} DPI ở kích thước in thật. Nếu có tệp gốc AI, PDF, EPS, SVG hoặc CDR thì gửi kèm.`,
    },
    {
      question: "Có được xem mẫu trước khi in không?",
      answer: `Có. Mỗi hợp đồng có ${F.freeSampleRounds} vòng mẫu in miễn phí, bạn duyệt mẫu rồi xưởng mới in hàng loạt.`,
    },
    {
      question: "Trả tiền thế nào?",
      answer:
        "Chuyển khoản theo các đợt trong hợp đồng: khi ký, trước giao, và sau giao nếu bạn có hạn mức công nợ. Không thu tiền khi giao hàng.",
    },
    {
      question: "Hàng lỗi thì sao?",
      answer: `Báo trong ${F.defectReportDays} ngày kể từ ngày giao, kèm ảnh. Hàng lỗi sản xuất được xử lý theo yêu cầu trả hàng; tiền hoàn bằng chuyển khoản.`,
    },
  );
  return items;
}

/** Section 9: native `details`, the first one open; the browser's own open and close. */
export function QuickFaq({ terms }: { terms: PrintTerms | null }) {
  const items = faqItems(terms);
  return (
    <LandingSection labelledBy="faq-title">
      <div className="grid grid-cols-12 gap-x-6">
        <div className="col-span-4">
          <SectionTitle id="faq-title">Khách hay hỏi trước khi gửi yêu cầu</SectionTitle>
          <SectionLink href={LANDING_LINKS.faq} className="mt-8">
            Xem tất cả câu hỏi
          </SectionLink>
        </div>
        <div className="border-border-default col-span-8 border-t">
          {items.map((item, index) => (
            <details
              key={item.question}
              open={index === 0}
              className="border-border-default group border-b"
            >
              <summary className="font-display focus-visible:ring-accent flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-xl leading-7 font-semibold focus-visible:ring-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                {item.question}
                <span
                  aria-hidden="true"
                  className="text-ink-tertiary text-2xl leading-none transition-transform duration-200 group-open:rotate-45 motion-reduce:transition-none"
                >
                  +
                </span>
              </summary>
              <p className="text-ink-secondary max-w-[44rem] pb-6 text-[1.0625rem] leading-7">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </LandingSection>
  );
}
