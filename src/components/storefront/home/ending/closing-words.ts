import { APP_ROUTES, STORE_ROUTES } from "@/constants";

import type { PrintLayout } from "../data/print-facts";
import { LAYOUT_NAMES, SEEDED_PRODUCT_TYPES } from "../data/product-looks";
import type { TriedPrint } from "../tried-print";

/** What the end of the page says and offers, by whether the visitor is a signed-in customer. */
export function closingFor(signedIn: boolean | undefined) {
  return signedIn
    ? {
        title: "Tiếp tục dự án thiết kế",
        body: "Quý khách hoàn thiện thiết kế, gửi duyệt và yêu cầu báo giá trong dự án.",
        primary: { label: "Mở dự án thiết kế", href: STORE_ROUTES.design.projects },
        secondary: null,
      }
    : {
        title: "Bắt đầu đặt hàng",
        body: "Nhân viên kinh doanh liên hệ và mở tài khoản.",
        primary: { label: "Mở tài khoản doanh nghiệp", href: APP_ROUTES.openAccount },
        secondary: { label: "Đăng nhập", href: APP_ROUTES.login },
      };
}

/** What this tab keeps of the visitor's choices (tried-print.ts): name and ink always, the rest once it was made. */
interface Chosen extends Pick<TriedPrint, "ink"> {
  /** The product's code in the print configuration. */
  product?: string | null | undefined;
  layout?: PrintLayout | null | undefined;
  quantity?: number | null | undefined;
}

const small = (text: string) => text.charAt(0).toLocaleLowerCase("vi") + text.slice(1);

/**
 * One sentence of what was chosen on the way down: "Ly giấy trắng, in quấn quanh thân, 5.000 cái, mực đỏ mận." The ink
 * is always known; alone it says what it does.
 */
export function chosenWords({ product, layout, quantity, ink }: Chosen): string {
  const words = [
    SEEDED_PRODUCT_TYPES.find(({ code }) => code === product)?.name,
    layout && `in ${small(LAYOUT_NAMES[layout])}`,
    quantity && `${quantity.toLocaleString("vi-VN")} cái`,
  ].filter((each) => typeof each === "string");
  if (!words.length) return `Đang in bằng mực ${small(ink)}.`;
  const said = [...words, `mực ${small(ink)}`].join(", ");
  return `${said.charAt(0).toLocaleUpperCase("vi")}${said.slice(1)}.`;
}
