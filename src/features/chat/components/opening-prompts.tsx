import type { ChatEntryContext } from "./use-chat-entry";

type ContextKind = NonNullable<ChatEntryContext>["contextKind"];

const GOODS_ASKED = [
  "Tôi muốn in logo lên sản phẩm này.",
  "Đặt ít nhất bao nhiêu thùng?",
  "Xin báo giá theo số lượng.",
] as const;

/** What is asked most often about each of the customer's things, in the customer's own voice. */
const ASKED: Readonly<Record<ContextKind, readonly string[]>> = {
  DESIGN_PROJECT: [
    "Xin báo giá cả dự án này.",
    "Xem giúp tôi hình in đã ổn chưa.",
    "In và giao các mẫu này mất bao lâu?",
  ],
  DESIGN: [
    "Xem giúp tôi hình in này.",
    "Xin báo giá thiết kế này.",
    "Màu in có khác trên màn hình không?",
  ],
  QUOTE: [
    "Tôi muốn đổi số thùng trong báo giá.",
    "Xem lại đơn giá giúp tôi.",
    "Khi nào có hàng nếu tôi chấp nhận?",
  ],
  ORDER: [
    "Khi nào đơn này giao tới?",
    "Tôi muốn đổi địa chỉ nhận hàng.",
    "Tôi muốn đặt lại đơn này.",
  ],
  CONTRACT: [
    "Tôi muốn sửa một điều khoản.",
    "Ký hợp đồng trên giấy được không?",
    "Tôi cần đổi lịch thanh toán.",
  ],
  PRODUCT: GOODS_ASKED,
  VARIANT: GOODS_ASKED,
  CUSTOMER_SKU: [
    "Tôi muốn đặt lại sản phẩm này.",
    "Xin báo giá theo số lượng.",
    "Đặt lại thì khi nào có hàng?",
  ],
};

/** A first sentence to begin with: a click writes it on the sheet, where it can still be changed. */
export function OpeningPrompts({
  kind,
  onPrompt,
}: {
  kind: ContextKind;
  onPrompt: (text: string) => void;
}) {
  return (
    <ul aria-label="Câu mở đầu gợi ý" className="mt-10 grid gap-x-6 gap-y-3 sm:grid-cols-3">
      {ASKED[kind].map((text) => (
        <li key={text}>
          <button
            type="button"
            onClick={() => onPrompt(text)}
            className="border-border-strong hover:border-ink-primary text-support min-h-11 w-full border-t pt-3 pb-2 text-left font-medium text-balance underline-offset-4 transition-colors hover:underline"
          >
            {text}
          </button>
        </li>
      ))}
    </ul>
  );
}
