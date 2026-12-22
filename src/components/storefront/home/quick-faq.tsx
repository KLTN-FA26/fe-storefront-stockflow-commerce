"use client";

import { useRef, useState, type KeyboardEvent } from "react";

import { cn } from "@/lib/cn";

import { LANDING_FACTS, LANDING_LINKS } from "./data/landing-facts";
import css from "./quick-faq.module.css";
import { column, LandingSection, SectionLink, SectionTitle } from "./section";
import { serif } from "./type";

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
        <SectionTitle id="faq-title">Khách hay hỏi trước khi gửi yêu cầu</SectionTitle>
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
              className={cn(serif.className, css.question)}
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
