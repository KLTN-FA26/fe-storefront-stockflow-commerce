import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Passage } from "../passage";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  usePathname: () => "/thanh-toan",
  useRouter: () => ({ push }),
}));

/** jsdom draws nothing, so the field's growth is one that a test ends by hand. */
const grown: { onfinish: (() => void) | null; cancel: () => void }[] = [];

function show() {
  render(
    <>
      <Passage />
      <div data-passage-field="" style={{ backgroundColor: "rgb(168, 58, 32)" }}>
        <a href="/huy-don#phi-huy" data-passage="">
          Hủy đơn hàng
        </a>
      </div>
      <a href="/lien-he">Liên hệ</a>
    </>,
  );
}

describe("Passage", () => {
  beforeEach(() => {
    push.mockClear();
    grown.length = 0;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    HTMLElement.prototype.animate = vi.fn(() => {
      const animation = { onfinish: null, cancel: vi.fn() };
      grown.push(animation);
      return animation as unknown as Animation;
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("grows the field a link lies on, in its colour, and goes on once it fills the window", () => {
    show();
    fireEvent.click(screen.getByRole("link", { name: "Hủy đơn hàng" }));
    expect(push).not.toHaveBeenCalled();
    expect(document.querySelector<HTMLElement>("[aria-hidden]")!.style.background).toBe(
      "rgb(168, 58, 32)",
    );
    grown[0]!.onfinish!();
    expect(push).toHaveBeenCalledExactlyOnceWith("/huy-don#phi-huy");
  });

  it("leaves a press meant for another tab, and every other link, to the browser", () => {
    show();
    fireEvent.click(screen.getByRole("link", { name: "Hủy đơn hàng" }), { ctrlKey: true });
    fireEvent.click(screen.getByRole("link", { name: "Liên hệ" }));
    expect(grown).toHaveLength(0);
  });

  it("stands aside for a visitor who asked for less motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    show();
    fireEvent.click(screen.getByRole("link", { name: "Hủy đơn hàng" }));
    expect(grown).toHaveLength(0);
  });
});
