import { LANDING_FACTS, LANDING_LINKS } from "./data/landing-facts";
import { hasEvery, type PrintFacts, type PrintMethodFact } from "./data/print-facts";
import { LandingSection, SectionLink, SectionTitle } from "./section";

const whole = new Intl.NumberFormat("vi-VN");
const F = LANDING_FACTS;

/** "In lụa từ 5.000 cái, in flexo từ 10.000 cái": every method with its own figure, in the configured order. */
const listed = (rows: readonly PrintMethodFact[], each: (row: PrintMethodFact) => string) =>
  rows
    .map((row, index) => `${index === 0 ? row.name : row.name.toLowerCase()} ${each(row)}`)
    .join(", ");

/**
 * The quick questions. The two about minimum quantity and print days state configured figures, so they are asked only
 * when the print configuration is known and every method declares its figure (see `print-facts.ts`).
 */
export function faqItems(facts: PrintFacts | null): { question: string; answer: string }[] {
  const rows = facts?.methods ?? [];
  const items: { question: string; answer: string }[] = [];
  if (hasEvery(rows, "minQuantity")) {
    items.push({
      question: "Đặt ít nhất bao nhiêu?",
      answer: `Tuỳ cách in: ${listed(rows, (row) => `thường từ ${whole.format(row.minQuantity ?? 0)} cái`)}. Hàng bán theo thùng nên số lượng được làm tròn theo thùng.`,
    });
  }
  if (hasEvery(rows, "leadTimeDays")) {
    items.push({
      question: "In mất bao lâu?",
      answer: `Riêng khâu in: ${listed(rows, (row) => `khoảng ${row.leadTimeDays} ngày làm việc`)}. Ngày giao của từng đợt được ghi trong hợp đồng.`,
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
export function QuickFaq({ facts }: { facts: PrintFacts | null }) {
  const items = faqItems(facts);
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
