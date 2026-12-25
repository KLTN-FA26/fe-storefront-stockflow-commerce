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

// jsdom lays nothing out, so nothing ever comes into its window: a test that wants something seen brings its own observer.
if (typeof globalThis.IntersectionObserver === "undefined") {
  globalThis.IntersectionObserver = class implements IntersectionObserver {
    readonly root = null;
    readonly rootMargin = "";
    readonly scrollMargin = "";
    readonly thresholds = [];
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords(): IntersectionObserverEntry[] {
      return [];
    }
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

// Under jsdom a file is read into a buffer of another realm, which Node's SubtleCrypto refuses; a view on it is taken.
const subtle = globalThis.crypto?.subtle;
if (subtle) {
  const digest = subtle.digest.bind(subtle);
  subtle.digest = (algorithm, data) =>
    digest(algorithm, ArrayBuffer.isView(data) ? data : new Uint8Array(data));
}
