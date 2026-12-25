import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { IntentLink } from "../intent-link";
import { PageError } from "../page-error";
import { groundOf } from "../screen-stops";

const link = vi.hoisted(() => vi.fn());
vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: { prefetch?: boolean | null; href: string }) => {
    link(prefetch);
    return <a {...props} />;
  },
}));

afterEach(() => link.mockClear());

describe("IntentLink", () => {
  it("fetches its page only once the pointer or the focus is on it", async () => {
    render(<IntentLink href="/">Trang chủ</IntentLink>);
    expect(link).toHaveBeenLastCalledWith(false);
    await userEvent.tab();
    expect(screen.getByRole("link", { name: "Trang chủ" })).toHaveFocus();
    expect(link).toHaveBeenLastCalledWith(null);
  });
});

describe("PageError", () => {
  it("says so and offers to try again or to leave", async () => {
    const retry = vi.fn();
    render(<PageError retry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Trang chưa tải được");
    await userEvent.click(screen.getByRole("button", { name: "Tải lại" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Về trang chủ" })).toHaveAttribute("href", "/");
  });
});

describe("groundOf", () => {
  it("is the nearest colour under an element", () => {
    render(
      <div style={{ backgroundColor: "rgb(1, 2, 3)" }}>
        <p style={{ backgroundColor: "rgba(9, 9, 9, 0)" }}>Chữ</p>
      </div>,
    );
    expect(groundOf(screen.getByText("Chữ"))).toBe("rgb(1, 2, 3)");
  });
});
