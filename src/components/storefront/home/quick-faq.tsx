"use client";

import { useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/cn";

import { LANDING_FACTS, LANDING_LINKS } from "./data/landing-facts";
import css from "./quick-faq.module.css";
import { column, LandingSection, SectionLink, SectionTitle } from "./section";

/** Questions the page has not answered above; the full list, with every rule, is the questions page's. */
export const FAQ_ITEMS: readonly { question: string; answer: string }[] = [
  {
    question: "Cần gửi tệp thiết kế nào?",
    answer:
      "Tệp ảnh PNG, JPEG hoặc WebP theo kích thước in thực tế. Nếu có tệp gốc AI, PDF, EPS, SVG hoặc CDR, Quý khách vui lòng gửi kèm.",
  },
  {
    question: "Ai duyệt thiết kế?",
    answer:
      "Nhân viên kinh doanh xem trước, bộ phận sản xuất duyệt kỹ thuật. Thiết kế chưa đạt được trả lại kèm lý do.",
  },
  {
    question: "Ai phụ trách đơn hàng?",
    answer: `Một nhân viên kinh doanh, từ khi báo giá đến khi hoàn tất giao hàng. Thời gian chat: ${LANDING_FACTS.chatHours}. Mục tiêu phản hồi tin nhắn đầu tiên: ${LANDING_FACTS.firstReplyMinutes} phút làm việc.`,
  },
  {
    question: "Xác minh hợp đồng bằng cách nào?",
    answer:
      "Quý khách quét mã QR trên trang chứng nhận ký điện tử đính kèm hợp đồng để mở trang xác minh.",
  },
  {
    question: "Có thể đổi địa điểm giao hàng không?",
    answer:
      "Có. Quý khách liên hệ nhân viên kinh doanh trước khi xe đầu tiên của đơn hàng rời kho. Thay đổi được ghi trong phụ lục hợp đồng và có thể phát sinh phụ phí.",
  },
  {
    question: "Khi nào có hóa đơn?",
    answer:
      "Hóa đơn điện tử GTGT được lập sau mỗi lần giao hàng thành công, theo số lượng thực giao, và gửi đến email nhận hóa đơn.",
  },
];

const STEPS: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/**
 * The questions on kraft, large enough to run down; the one chosen reaches over into the paper beside it, where its
 * answer stands alone. One is open from the start, and nothing below moves when another is.
 */
export function QuickFaq() {
  const [open, setOpen] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const last = FAQ_ITEMS.length - 1;
  const walk = (event: KeyboardEvent) => {
    const step = STEPS[event.key];
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? last
          : step
            ? (open + step + last + 1) % (last + 1)
            : null;
    if (next === null) return;
    event.preventDefault();
    setOpen(next);
    tabs.current[next]?.focus();
  };
  return (
    <LandingSection labelledBy="faq-title" className={cn(css.ground, "text-stock-ink")}>
      <div className={cn(column, css.scene)}>
        <SectionTitle id="faq-title">Câu hỏi thường gặp</SectionTitle>
        <div
          role="tablist"
          aria-orientation="vertical"
          aria-labelledby="faq-title"
          className={css.questions}
          onKeyDown={walk}
        >
          {FAQ_ITEMS.map((item, index) => (
            <button
              key={item.question}
              ref={(node) => {
                tabs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={`hoi-${index}`}
              aria-controls={`dap-${index}`}
              aria-selected={index === open}
              tabIndex={index === open ? 0 : -1}
              className={css.question}
              onClick={() => setOpen(index)}
            >
              {item.question}
            </button>
          ))}
        </div>
        <div className={css.answers}>
          {FAQ_ITEMS.map((item, index) => (
            <p
              key={item.question}
              role="tabpanel"
              id={`dap-${index}`}
              aria-labelledby={`hoi-${index}`}
              tabIndex={0}
              hidden={index !== open}
              className={css.answer}
              style={{ ["--at" as string]: index / last }}
            >
              {item.answer}
            </p>
          ))}
        </div>
        <SectionLink href={LANDING_LINKS.faq} className="self-start">
          Xem tất cả câu hỏi
        </SectionLink>
      </div>
    </LandingSection>
  );
}
