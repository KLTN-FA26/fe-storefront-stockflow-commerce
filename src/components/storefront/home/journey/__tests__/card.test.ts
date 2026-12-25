import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The worker that asks the graphics card, with the answers in the test's hands. */
class Card {
  onmessage: (() => void) | null = null;
  onerror: (() => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() {
    cards.push(this);
  }
}
let cards: Card[] = [];

const withWorkers = () => {
  vi.stubGlobal("Worker", Card);
  vi.stubGlobal("URL", Object.assign(class extends URL {}, { createObjectURL: () => "blob:0" }));
};

/** As a page finds it that has asked nothing yet. */
const fresh = async () => {
  vi.resetModules();
  return import("../card");
};
const opened = async () => (await fresh()).cardRests;
const goesOn = (waits: Promise<unknown>) => {
  const on = vi.fn();
  void waits.then(on);
  return on;
};

beforeEach(() => {
  cards = [];
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("waiting for the graphics card", () => {
  it("keeps nobody where there is no worker to ask it", async () => {
    vi.stubGlobal("Worker", undefined);
    const cardRests = await opened();
    await expect(cardRests()).resolves.toBeUndefined();
  });

  it("lets everybody go on when their own question is answered", async () => {
    withWorkers();
    const cardRests = await opened();
    const [first, second] = [goesOn(cardRests()), goesOn(cardRests())];
    await vi.advanceTimersByTimeAsync(100);
    expect(cards).toHaveLength(1);
    expect(first).not.toHaveBeenCalled();
    cards[0]!.onmessage!();
    await vi.advanceTimersByTimeAsync(0);
    expect(first).toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
    cards[0]!.onmessage!();
    await vi.advanceTimersByTimeAsync(0);
    expect(second).toHaveBeenCalled();
  });

  it("holds the film up for three seconds at most, and sends the worker away when nobody asks any more", async () => {
    withWorkers();
    const cardRests = await opened();
    const on = goesOn(cardRests());
    await vi.advanceTimersByTimeAsync(2900);
    expect(on).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(200);
    expect(on).toHaveBeenCalled();
    expect(cards[0]!.terminate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(7000);
    expect(cards[0]!.terminate).toHaveBeenCalled();
  });

  it("goes on without the worker when that breaks down", async () => {
    withWorkers();
    const cardRests = await opened();
    const on = goesOn(cardRests());
    cards[0]!.onerror!();
    await vi.advanceTimersByTimeAsync(0);
    expect(on).toHaveBeenCalled();
    await expect(cardRests()).resolves.toBeUndefined();
    expect(cards).toHaveLength(1);
  });
});

describe("waiting for the page and the card", () => {
  const page = { calm: false, gone: false };
  const waits = async () => {
    const { allRests } = await fresh();
    return goesOn(
      allRests(
        () => page.calm,
        () => page.gone,
      ),
    );
  };
  beforeEach(() => Object.assign(page, { calm: false, gone: false }));

  it("goes on once both rest, and asks the card anew when the page has moved meanwhile", async () => {
    withWorkers();
    const on = await waits();
    await vi.advanceTimersByTimeAsync(500);
    expect(cards).toHaveLength(0);

    page.calm = true;
    await vi.advanceTimersByTimeAsync(20);
    page.calm = false;
    cards[0]!.onmessage!();
    await vi.advanceTimersByTimeAsync(100);
    expect(on).not.toHaveBeenCalled();

    page.calm = true;
    await vi.advanceTimersByTimeAsync(20);
    expect(cards[0]!.postMessage).toHaveBeenCalledTimes(2);
    cards[0]!.onmessage!();
    await vi.advanceTimersByTimeAsync(0);
    expect(on).toHaveBeenCalledWith(true);
  });

  it("says so when nobody waits any more", async () => {
    const on = await waits();
    page.gone = true;
    await vi.advanceTimersByTimeAsync(20);
    expect(on).toHaveBeenCalledWith(false);
  });
});
