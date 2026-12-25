import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";

import { DesignGuidePage } from "../../design-guide-page";

const session = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/lib/auth/use-signed-in", () => ({ useSignedIn: () => session.signedIn }));

describe("DesignGuidePage", () => {
  afterEach(() => {
    session.signedIn = false;
  });

  it("has one way to the design tool: over an account for a visitor, at once for a customer", () => {
    const { unmount } = render(<DesignGuidePage />);
    expect(screen.getByRole("link", { name: "Mở tài khoản" })).toHaveAttribute(
      "href",
      APP_ROUTES.openAccount,
    );
    expect(screen.queryByRole("link", { name: "Tạo thiết kế mới" })).toBeNull();
    unmount();

    session.signedIn = true;
    render(<DesignGuidePage />);
    expect(screen.getByRole("link", { name: "Tạo thiết kế mới" })).toHaveAttribute(
      "href",
      STORE_ROUTES.design.new,
    );
    expect(screen.queryByRole("link", { name: "Mở tài khoản" })).toBeNull();
  });

  it("keeps the places other pages lead to, each under a heading of its own", () => {
    const { container } = render(<DesignGuidePage />);
    for (const id of ["tep-nhan", "kiem-truoc", "ai-duyet", "mau-man-hinh", "noi-dung"])
      expect(container.querySelector(`#${id} :is(h2, h3)`), id).not.toBeNull();
  });
});
