import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import { IntentLink } from "../intent-link";

vi.mock("next/link", () => ({
  default: ({ prefetch, ...link }: ComponentProps<"a"> & { prefetch?: boolean | null }) => (
    <a {...link} data-ahead={prefetch === false ? "no" : "yes"} />
  ),
}));

const link = () => screen.getByRole("link", { name: "Thanh toán" });

describe("a link that waits for an intent", () => {
  it("fetches nothing ahead while it is only in sight", () => {
    render(<IntentLink href="/thanh-toan">Thanh toán</IntentLink>);
    expect(link()).toHaveAttribute("data-ahead", "no");
  });

  it("fetches the page once the pointer comes to it", async () => {
    render(<IntentLink href="/thanh-toan">Thanh toán</IntentLink>);
    await userEvent.hover(link());
    expect(link()).toHaveAttribute("data-ahead", "yes");
  });

  it("fetches the page once the keyboard comes to it", async () => {
    render(<IntentLink href="/thanh-toan">Thanh toán</IntentLink>);
    await userEvent.tab();
    expect(link()).toHaveFocus();
    expect(link()).toHaveAttribute("data-ahead", "yes");
  });

  it("leaves the handlers of the one who places it in force", async () => {
    const onPointerEnter = vi.fn();
    const onFocus = vi.fn();
    render(
      <IntentLink href="/thanh-toan" onPointerEnter={onPointerEnter} onFocus={onFocus}>
        Thanh toán
      </IntentLink>,
    );
    await userEvent.hover(link());
    await userEvent.tab();
    expect(onPointerEnter).toHaveBeenCalledOnce();
    expect(onFocus).toHaveBeenCalledOnce();
  });
});
