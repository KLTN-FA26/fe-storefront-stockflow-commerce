import { LANDING_FACTS, LANDING_LINKS } from "./data/landing-facts";
import { LandingSection, SectionLink, SectionTitle } from "./section";

/** Questions the page has not answered above; the full list, with every rule, is the questions page's. */
export const FAQ_ITEMS: readonly { question: string; answer: string }[] = [
  {
    question: "Tôi cần gửi tệp gì?",
    answer:
      "Ảnh PNG, JPEG hoặc WebP ở kích thước in thật. Nếu có tệp gốc AI, PDF, EPS, SVG hoặc CDR thì gửi kèm.",
  },
  {
    question: "Ai duyệt thiết kế?",
    answer:
      "Nhân viên Sale xem trước, điều phối sản xuất duyệt kỹ thuật. Thiết kế bị trả lại luôn có ghi lý do.",
  },
  {
    question: "Ai theo đơn của tôi?",
    answer: `Một nhân viên Sale, từ báo giá đến chuyến giao cuối. Chat từ ${LANDING_FACTS.chatHours}, trả lời tin đầu trong khoảng ${LANDING_FACTS.firstReplyMinutes} phút.`,
  },
  {
    question: "Làm sao kiểm một hợp đồng là thật?",
    answer: "Quét mã QR trên trang chứng thực chữ ký của hợp đồng để mở trang xác minh.",
  },
  {
    question: "Đổi địa chỉ giao được không?",
    answer:
      "Được, qua nhân viên Sale, tới trước khi xe đầu tiên của đơn nhận hàng. Thay đổi ghi vào phụ lục hợp đồng và có thể có phụ phí.",
  },
  {
    question: "Khi nào có hoá đơn?",
    answer:
      "Sau mỗi lần giao thành công, theo số lượng thực giao. Hoá đơn gửi về email nhận hoá đơn.",
  },
];

/** Native `details`; the browser's own open and close. */
export function QuickFaq() {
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
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} className="border-border-default group border-b">
              <summary className="font-display focus-visible:ring-accent flex cursor-pointer list-none items-center justify-between gap-6 py-[clamp(0.875rem,2.2svh,1.5rem)] text-lg leading-7 font-semibold focus-visible:ring-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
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
