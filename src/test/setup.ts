import "@testing-library/jest-dom/vitest";

import { vi } from "vitest";

// next/font is a compiler step, so outside a build its functions do not exist. The public pages' face is only a name here.
vi.mock("next/font/google", () => ({
  Hanken_Grotesk: () => ({ style: { fontFamily: "Hanken Grotesk" } }),
  Noto_Serif_Display: () => ({
    className: "",
    variable: "",
    style: { fontFamily: "Noto Serif Display" },
  }),
}));

// jsdom has no ResizeObserver; Radix (radio group, select) measures with it.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// jsdom lacks the pointer-capture and scrolling APIs used by Radix Select; node-environment tests have no DOM.
if (typeof HTMLElement !== "undefined") {
  for (const [name, value] of Object.entries({
    hasPointerCapture: (): boolean => false,
    setPointerCapture: () => {},
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
  })) {
    if (!(name in HTMLElement.prototype))
      Object.defineProperty(HTMLElement.prototype, name, { configurable: true, value });
  }
}
