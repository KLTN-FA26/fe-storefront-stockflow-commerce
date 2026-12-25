import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useOnScreen } from "../components/use-on-screen";

// jsdom has no layout: the test says what of the watched element is in sight.
let watched: Element[] = [];
let tell: (entry: Partial<IntersectionObserverEntry>) => void = () => undefined;

beforeEach(() => {
  watched = [];
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
        tell = (entry) => callback([entry]);
      }
      observe(element: Element) {
        watched.push(element);
      }
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

const WINDOW = { height: 720 } as DOMRectReadOnly;
const showing = (height: number, of: number) => ({
  intersectionRatio: height / of,
  intersectionRect: { height } as DOMRectReadOnly,
  rootBounds: WINDOW,
});

function Page({ id, children }: { id: string; children?: React.ReactNode }) {
  const seen = useOnScreen(id, "button");
  return (
    <>
      <section id="paper">{children}</section>
      <p>{seen ? "in sight" : "out of sight"}</p>
    </>
  );
}

it("watches the button a paper has, so that a paper cut at its head still counts", () => {
  render(
    <Page id="paper">
      <button>Duyệt cả 2 mẫu</button>
    </Page>,
  );
  expect(watched.at(-1)).toBe(screen.getByRole("button"));
  act(() => tell(showing(42, 42)));
  expect(screen.getByText("in sight")).toBeInTheDocument();
  act(() => tell(showing(10, 42)));
  expect(screen.getByText("out of sight")).toBeInTheDocument();
});

it("watches a paper without one as a whole: most of it, or half a window of a tall one", () => {
  render(<Page id="paper" />);
  expect(watched.at(-1)).toHaveAttribute("id", "paper");
  act(() => tell(showing(400, 900)));
  expect(screen.getByText("in sight")).toBeInTheDocument();
  act(() => tell(showing(300, 900)));
  expect(screen.getByText("out of sight")).toBeInTheDocument();
});

it("says no of what is not in the page", () => {
  render(<Page id="elsewhere" />);
  expect(watched).toEqual([]);
  expect(screen.getByText("out of sight")).toBeInTheDocument();
});
