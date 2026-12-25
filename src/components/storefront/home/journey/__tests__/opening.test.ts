import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { JOURNEY_OPENING_SCRIPT } from "../opening";

let calmer = false;
const stub = (name: string, value: unknown) => vi.stubGlobal(name, value);

beforeEach(() => {
  calmer = false;
  stub("matchMedia", () => ({ matches: calmer }));
  stub("WebGL2RenderingContext", class {});
  stub("scrollBy", vi.fn());
});
afterEach(() => {
  // What the script still listens for goes with a film that is there.
  delete document.querySelector<HTMLElement>("section")?.dataset.opening;
  window.dispatchEvent(new Event("scroll"));
  window.dispatchEvent(new WheelEvent("wheel", { deltaY: 100 }));
  history.replaceState(null, "", "/");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The page at the moment the browser comes to the script in it, opened in that way and at that address. */
function opened(type: NavigationTimingType, address = "/") {
  history.replaceState(null, "", address);
  vi.spyOn(performance, "getEntriesByType").mockReturnValue([
    { type } as PerformanceNavigationTiming,
  ]);
  document.body.innerHTML = '<section data-journey data-live="false"></section>';

  new Function(JOURNEY_OPENING_SCRIPT)();
  return document.querySelector<HTMLElement>("section")!;
}
const movedTo = (y: number) => {
  stub("scrollY", y);
  window.dispatchEvent(new Event("scroll"));
};
const turned = () => {
  const event = new WheelEvent("wheel", { deltaY: 100, cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

describe("the page before the film is there", () => {
  it("is laid out for it at once, with the opening screen on it", () => {
    const { dataset } = opened("navigate");
    expect(dataset).toMatchObject({ live: "true", opening: "" });
  });

  it("stays stacked for a visitor who asked for less motion", () => {
    calmer = true;
    expect(opened("navigate").dataset.live).toBe("false");
  });

  it("shows nothing of the opening where the browser itself opens the page further down", () => {
    for (const [type, address] of [
      ["reload", "/"],
      ["back_forward", "/"],
      ["navigate", "/#gia-thi-truong"],
    ] as const) {
      const { dataset } = opened(type, address);
      movedTo(3000);
      expect(dataset.opening).toBe("further");
      delete dataset.opening;
      movedTo(0);
    }
  });

  it("keeps the opening for a hand that has moved the page before the film could follow it", () => {
    const { dataset } = opened("navigate");
    movedTo(300);
    expect(dataset.opening).toBe("");
  });

  it("keeps the first two notches of the wheel, then lets the page go", () => {
    const { dataset } = opened("navigate");
    expect(turned()).toBe(true);
    expect(turned()).toBe(true);
    expect(dataset.held).toBe("200");
    expect(turned()).toBe(false);
    expect(dataset.held).toBeUndefined();
    expect(scrollBy).toHaveBeenCalledWith(0, 200);
    expect(turned()).toBe(false);
  });
});
