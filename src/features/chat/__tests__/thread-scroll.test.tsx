import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useThreadScroll } from "../components/use-thread-scroll";

// jsdom has no layout and no observers that fire: capture the callbacks and give the log a height of its own.
const observers: Array<() => void> = [];
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        observers.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  observers.length = 0;
  vi.unstubAllGlobals();
});

function Log({ seq, oldest = 1 }: { seq: number; oldest?: number }) {
  const { scroller, onScroll } = useThreadScroll({ seq, oldest, mine: false });
  return <div ref={scroller} onScroll={onScroll} data-testid="log" />;
}

describe("useThreadScroll keeps the end in view while the customer is there (S04-5)", () => {
  it("follows the end when the log resizes (a card fills in, a banner grows the footer)", () => {
    const { getByTestId } = render(<Log seq={1} />);
    const log = getByTestId("log");
    Object.defineProperty(log, "scrollHeight", { configurable: true, value: 900 });

    act(() => observers.forEach((follow) => follow()));

    expect(log.scrollTop).toBe(900);
  });

  it("leaves a customer who scrolled up reading an older card where they are", () => {
    const { getByTestId } = render(<Log seq={1} />);
    const log = getByTestId("log");
    Object.defineProperty(log, "scrollHeight", { configurable: true, value: 900 });
    Object.defineProperty(log, "clientHeight", { configurable: true, value: 400 });
    log.scrollTop = 100;
    act(() => {
      log.dispatchEvent(new Event("scroll"));
    });

    act(() => observers.forEach((follow) => follow()));

    expect(log.scrollTop).toBe(100);
  });
});

describe("paging upwards", () => {
  const heightOf = (log: HTMLElement, height: number) =>
    Object.defineProperty(log, "scrollHeight", { configurable: true, value: height });

  it("keeps in place what was at the top when older messages come in above it", () => {
    const { getByTestId, rerender } = render(<Log seq={9} oldest={5} />);
    const log = getByTestId("log");
    heightOf(log, 900);
    Object.defineProperty(log, "clientHeight", { configurable: true, value: 400 });
    rerender(<Log seq={9} oldest={5} />);
    log.scrollTop = 0;
    act(() => {
      log.dispatchEvent(new Event("scroll"));
    });

    heightOf(log, 1500);
    rerender(<Log seq={9} oldest={1} />);

    // The 600 that came in above are scrolled past.
    expect(log.scrollTop).toBe(600);
  });
});

describe("where the newest message is read from", () => {
  const WINDOW = 400;
  // A layout for jsdom: the messages stand under each other at the heights they are given.
  const rect = (top: number, height: number) => ({ top, bottom: top + height, height }) as DOMRect;
  const heightOf = (element: Element) => Number(element.getAttribute("data-height"));
  const heightsOf = (elements: readonly Element[]) =>
    elements.reduce((sum, one) => sum + heightOf(one), 0);
  beforeEach(() => {
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(WINDOW);
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(function (this: Element) {
      return heightsOf([...this.querySelectorAll("[data-height]")]);
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      const log = this.closest<HTMLElement>("[data-testid=log]");
      if (!log || log === this) return rect(0, WINDOW);
      const all = [...log.querySelectorAll("[data-height]")];
      return rect(heightsOf(all.slice(0, all.indexOf(this))) - log.scrollTop, heightOf(this));
    });
  });
  afterEach(() => vi.restoreAllMocks());

  interface TalkProps {
    heights: readonly number[];
    /** Fewer than the heights: the last of them is no message, but asked under the messages. */
    messages?: number;
    mine?: boolean;
    /** Which of them is a paper lying open. */
    paper?: number;
  }

  function Talk({ heights, messages = heights.length, mine = false, paper }: TalkProps) {
    const { scroller, onScroll, unseen, toNewest } = useThreadScroll({
      seq: messages,
      oldest: 1,
      mine,
    });
    return (
      <>
        <div ref={scroller} onScroll={onScroll} data-testid="log">
          <div>
            {heights.map((height, index) => (
              <p
                key={index}
                data-height={height}
                data-open-paper={index === paper ? "" : undefined}
              />
            ))}
          </div>
        </div>
        <button onClick={toNewest}>{unseen}</button>
      </>
    );
  }

  it("is the head of the last open paper when a talk is opened, if what follows still begins there", () => {
    const { getByTestId } = render(<Talk heights={[500, 380, 90]} paper={1} />);
    expect(getByTestId("log").scrollTop).toBe(570);
    const { getAllByTestId } = render(<Talk heights={[500, 320, 200]} paper={1} />);
    expect(getAllByTestId("log")[1]?.scrollTop).toBe(484);
  });

  it("is the end of the talk", () => {
    const { getByTestId } = render(<Talk heights={[500, 80]} />);
    expect(getByTestId("log").scrollTop).toBe(180);
  });

  it("is the head of a paper taller than the window, and stays there while its pictures come in", () => {
    const { getByTestId, rerender } = render(<Talk heights={[500, 300]} />);
    expect(getByTestId("log").scrollTop).toBe(400);
    rerender(<Talk heights={[500, 700]} />);
    act(() => observers.forEach((follow) => follow()));
    // With a little air over it.
    expect(getByTestId("log").scrollTop).toBe(484);
  });

  it("leaves who reads such a paper in peace: what comes under it is counted, not jumped to", () => {
    const { getByTestId, getByRole, rerender } = render(<Talk heights={[500, 700]} />);
    rerender(<Talk heights={[500, 700, 80]} />);
    act(() => observers.forEach((follow) => follow()));
    expect(getByTestId("log").scrollTop).toBe(484);
    expect(getByRole("button")).toHaveTextContent("1");
    act(() => getByRole("button").click());
    expect(getByTestId("log").scrollTop).toBe(880);
    expect(getByRole("button")).toHaveTextContent("0");
  });

  it("is the head of such a paper too when it comes in while the customer is at the end", () => {
    const { getByTestId, getByRole, rerender } = render(<Talk heights={[500, 80]} />);
    rerender(<Talk heights={[500, 80, 700]} />);
    act(() => observers.forEach((follow) => follow()));
    expect(getByTestId("log").scrollTop).toBe(564);
    expect(getByRole("button")).toHaveTextContent("0");
  });

  it("is followed to what is asked under the messages, once that comes in", () => {
    const { getByTestId, rerender } = render(<Talk heights={[500, 80]} />);
    rerender(<Talk heights={[500, 80, 200]} messages={2} />);
    act(() => observers.forEach((follow) => follow()));
    expect(getByTestId("log").scrollTop).toBe(380);
  });

  it("is gone to with the customer's own words, wherever they were reading", () => {
    const { getByTestId, rerender } = render(<Talk heights={[500, 700]} />);
    rerender(<Talk heights={[500, 700, 80]} mine />);
    expect(getByTestId("log").scrollTop).toBe(880);
  });

  it("is followed again once the customer has gone down to the end", () => {
    const { getByTestId, getByRole, rerender } = render(<Talk heights={[500, 700]} />);
    const log = getByTestId("log");
    log.scrollTop = 790;
    act(() => {
      log.dispatchEvent(new Event("scroll"));
    });
    rerender(<Talk heights={[500, 700, 80]} />);
    expect(log.scrollTop).toBe(880);
    expect(getByRole("button")).toHaveTextContent("0");
  });
});
