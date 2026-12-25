import { NextSteps } from "./next-steps";

import type { ReactNode } from "react";

/** One thing the claim asks for, under its own large heading. */
export function ReturnPart({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: string | null;
  children?: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-[calc(var(--header-h)+1.5rem)]"
    >
      <h2 id={`${id}-heading`} className="text-section font-semibold">
        {title}
      </h2>
      {note ? <p className="text-support text-ink-secondary text-pretty">{note}</p> : null}
      {children ? <div className="mt-5">{children}</div> : null}
    </section>
  );
}

const NEXT = [
  {
    title: "Chúng tôi xem ảnh",
    text: "Nhân viên kinh doanh duyệt hoặc từ chối yêu cầu trong giờ làm việc.",
  },
  {
    title: "Quý khách gửi hàng về",
    text: "Đúng số lượng được duyệt, trước hạn ghi trên yêu cầu, có số yêu cầu trên từng thùng.",
  },
  {
    title: "Chúng tôi hoàn tiền",
    text: "Giá trị hàng kho nhận lại được trừ vào các đợt thanh toán còn nợ, phần đã trả được chuyển khoản lại.",
  },
];

/** The only way out of a claim is money back: said before it is sent. */
export function AfterSending() {
  return (
    <NextSteps steps={NEXT}>
      Cần hàng khác thay thế, Quý khách nhắn cho chúng tôi để lập báo giá mới.
    </NextSteps>
  );
}
