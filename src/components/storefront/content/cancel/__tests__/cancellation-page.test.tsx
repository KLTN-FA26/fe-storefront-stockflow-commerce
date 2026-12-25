import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";
import { tryPrint } from "@/components/storefront/home/tried-print";

import { AfterCancel } from "../after-cancel";
import { FeeBars } from "../fee-bars";
import { Request } from "../request";
import { Stages } from "../stages";

const session = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/lib/auth/use-signed-in", () => ({ useSignedIn: () => session.signedIn }));

/** Words that may be kept together by a space that does not break. */
const words = (text: string) => new RegExp(`^${text.replaceAll(" ", "\\s").replace("?", "\\?")}$`);

const stages = () =>
  within(screen.getByRole("group", { name: words("Đơn hàng đang ở giai đoạn nào?") })).getAllByRole(
    "radio",
  );

describe("the cancellation page", () => {
  afterEach(() => {
    session.signedIn = false;
    act(() => tryPrint({ name: DEFAULT_NAME }));
  });

  it("answers all three stages at once and opens on the one that costs nothing", () => {
    render(<Stages />);
    const [free, agreed, gone] = stages();
    expect(free).toHaveAccessibleName(words("Chưa sản xuất hàng loạt"));
    expect(free).toHaveAccessibleDescription(/^0 đồng Hoàn lại toàn\sbộ/);
    expect(free).toBeChecked();
    expect(agreed).toHaveAccessibleName(words("Đã bắt đầu sản xuất hàng loạt"));
    expect(agreed).toHaveAccessibleDescription(/^Khi chúng tôi đồng ý Hai bên thỏa thuận phí\shủy/);
    expect(gone).toHaveAccessibleName("Xe đầu tiên của đơn hàng đã rời kho");
    expect(gone).toHaveAccessibleDescription(/^Không hủy được Hàng lỗi/);
  });

  it("is walked through with the arrow keys, and picked by the words of a stage", async () => {
    const user = userEvent.setup();
    render(<Stages />);
    await user.tab();
    await user.keyboard("[ArrowRight]");
    expect(stages()[1]).toBeChecked();
    await user.click(screen.getByLabelText("Xe đầu tiên của đơn hàng đã rời kho"));
    expect(stages()[2]).toBeChecked();
    expect(stages()[0]).not.toBeChecked();
  });

  it("shows the request with its three reasons, made out to the name the visitor tries", () => {
    render(<Request />);
    act(() => tryPrint({ name: "Quầy Ộ" }));
    const sheet = screen.getByRole("figure", { name: "Yêu cầu hủy đơn hàng" });
    expect(sheet).toHaveTextContent("Khách hàngQuầy Ộ");
    act(() => tryPrint({ name: DEFAULT_NAME }));
    expect(sheet).toHaveTextContent("Khách hàngTên doanh nghiệp");
    expect(within(sheet).getAllByRole("listitem")).toHaveLength(3);
  });

  it("leads to the orders, a visitor through the login", () => {
    const { unmount } = render(<Request />);
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      "/login?next=%2Faccount%2Forders",
    );
    unmount();
    session.signedIn = true;
    render(<Request />);
    expect(screen.getByRole("link", { name: "Đơn hàng của tôi" })).toHaveAttribute(
      "href",
      "/account/orders",
    );
  });

  it("draws both cases of the fee, and leads from what comes back to how it is paid", () => {
    render(<FeeBars />);
    expect(
      screen.getByRole("heading", { name: "Đã thanh toán ít hơn phí hủy" }).parentElement,
    ).toHaveTextContent(/Còn thiếu.*3\s*ngày/);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/thanh-toan#hoan-tien");
  });

  it("signs the contract only in the half that comes after the signature", () => {
    render(<AfterCancel />);
    const half = (name: string) => screen.getByRole("heading", { name }).parentElement!;
    expect(half("Hủy trước khi ký")).toHaveTextContent(/không tính phí\.Khách hàng ký/);
    expect(half("Hủy trước khi ký").querySelector("svg")).toBeNull();
    expect(half("Hủy sau khi ký").querySelector("svg")).not.toBeNull();
  });
});
