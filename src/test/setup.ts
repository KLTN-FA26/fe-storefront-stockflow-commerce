import "@testing-library/jest-dom/vitest";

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
