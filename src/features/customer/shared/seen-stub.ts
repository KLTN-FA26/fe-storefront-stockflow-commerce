import { vi } from "vitest";

/** For tests: jsdom lays nothing out and has no IntersectionObserver, so here all of the page is in the window at once. */
export function stubSeen() {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(private readonly report: IntersectionObserverCallback) {}
      observe(target: Element) {
        this.report(
          [{ isIntersecting: true, target } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );
}
