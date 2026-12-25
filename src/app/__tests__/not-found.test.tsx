import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import NotFound from "../not-found";

const session = vi.hoisted(() => ({ signedIn: false as boolean | undefined }));
vi.mock("@/lib/auth/use-signed-in", () => ({ useSignedIn: () => session.signedIn }));
vi.mock("@/components/storefront/storefront-shell", () => ({
  StorefrontShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

const ways = () => screen.getAllByRole("link").map((link) => link.textContent);

describe("a page that does not exist", () => {
  it("says so under one title and offers a visitor what opens for them", () => {
    session.signedIn = false;
    render(<NotFound />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Không tìm thấy trang");
    expect(screen.getByRole("img", { name: /404/ })).toBeInTheDocument();
    expect(ways()).toEqual(["Về trang chủ", "Sản phẩm", "Liên hệ"]);
  });

  it("leads a customer to their orders first", () => {
    session.signedIn = true;
    render(<NotFound />);
    expect(ways()).toEqual(["Về trang chủ", "Đơn hàng của tôi", "Liên hệ"]);
  });
});
