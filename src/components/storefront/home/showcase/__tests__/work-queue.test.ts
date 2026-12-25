import { describe, expect, it, vi } from "vitest";

import { doInTurn, type Stretch } from "../work-queue";

const finished = (stretches: Stretch[], calm = () => true, patience?: number) =>
  new Promise<void>((done) => void doInTurn(stretches, calm, done, patience));

describe("work done in calm moments", () => {
  it("does one stretch after another and waits for what they wait for", async () => {
    const told: string[] = [];
    function* stretch(name: string): Stretch {
      told.push(`${name} 1`);
      yield Promise.resolve().then(() => told.push(`${name} arrives`));
      told.push(`${name} 2`);
    }
    await finished([stretch("a"), stretch("b")]);
    expect(told).toEqual(["a 1", "a arrives", "a 2", "b 1", "b arrives", "b 2"]);
  });

  it("goes on with the next when one fails", async () => {
    const told: string[] = [];
    function* broken(): Stretch {
      yield Promise.reject(new Error("no picture"));
      told.push("never");
    }
    function* whole(): Stretch {
      yield;
      told.push("whole");
    }
    await finished([broken(), whole()]);
    expect(told).toEqual(["whole"]);
  });

  it("does nothing while something moves, until its patience ends", async () => {
    let moving = true;
    const piece = vi.fn();
    function* stretch(): Stretch {
      piece();
      yield;
    }
    const all = finished([stretch()], () => !moving, Infinity);
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(piece).not.toHaveBeenCalled();
    moving = false;
    await all;
    expect(piece).toHaveBeenCalledOnce();

    await finished([stretch()], () => false, 0);
    expect(piece).toHaveBeenCalledTimes(2);
  });

  it("puts away what was begun when it is stopped", async () => {
    const freed = vi.fn();
    function* stretch(): Stretch {
      try {
        yield new Promise(() => {});
      } finally {
        freed();
      }
    }
    const work = doInTurn([stretch()], () => true);
    await new Promise((resolve) => setTimeout(resolve, 60));
    work.stop();
    expect(freed).toHaveBeenCalledOnce();
  });
});
