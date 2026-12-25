import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ScreenStops } from "../screen-stops";

const HEADER = 64;
const ROOM = 800;

/** Two screens of a page that stops, the second with a step of its own further down. */
function Page() {
  return (
    <>
      <header data-tall={HEADER} />
      <main>
        <section data-stop data-at={HEADER} data-tall={ROOM} />
        <section data-stop data-at={HEADER + ROOM} data-tall={ROOM}>
          <h2 id="bao-gia" data-at={HEADER + ROOM + 500}>
            Yêu cầu và nhận báo giá
          </h2>
        </section>
      </main>
      <ScreenStops />
    </>
  );
}

let y = 0;
const frames = async () => {
  for (let i = 0; i < 10; i++) await new Promise((done) => requestAnimationFrame(done));
};

beforeEach(() => {
  y = 0;
  vi.stubGlobal("innerHeight", HEADER + ROOM);
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.spyOn(window, "scrollY", "get").mockImplementation(() => y);
  vi.stubGlobal("scrollTo", ({ top }: ScrollToOptions) => {
    y = top ?? y;
  });
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return Number(this.dataset.tall ?? 0);
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return new DOMRect(0, Number(this.getAttribute("data-at") ?? 0) - y, 100, 100);
  });
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(HEADER + 3 * ROOM);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, "", "/");
});

describe("a page that stops at whole screens, opened at a step of it", () => {
  it("stands at the step's screen", () => {
    window.history.replaceState(null, "", "/quy-trinh-dat-hang#bao-gia");
    render(<Page />);
    expect(y).toBe(ROOM);
  });

  it("is brought back to that screen after the browser went to the step itself", async () => {
    window.history.replaceState(null, "", "/quy-trinh-dat-hang#bao-gia");
    render(<Page />);
    y = Number(screen.getByRole("heading").getAttribute("data-at"));
    await act(frames);
    expect(y).toBe(ROOM);
  });

  it("is left where the visitor has gone meanwhile", async () => {
    window.history.replaceState(null, "", "/quy-trinh-dat-hang#bao-gia");
    render(<Page />);
    fireEvent.pointerDown(document.body);
    y = 0;
    await act(frames);
    expect(y).toBe(0);
  });
});
