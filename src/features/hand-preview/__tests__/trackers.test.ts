import { beforeEach, describe, expect, it, vi } from "vitest";

import { openTrackers } from "../engine/trackers";

import type { Seen, Tracker } from "../engine/tracker";

type Kind = "CPU 1" | "GPU 2" | "CPU 2";
type Made = Tracker & { kind: Kind; closed: boolean; looks: number; die: () => void };

const files = vi.hoisted(() => ({
  made: [] as unknown[],
  /** How long each kind takes to look when it is made, or that it cannot be made, and how long on the camera's pictures. */
  warm: {} as Record<string, number | "fails">,
  live: {} as Record<string, number>,
}));
const made = files.made as Made[];

vi.mock("../engine/tracker", () => ({
  openTracker: (_folder: string, how: { delegate: string; hands: number }): Tracker => {
    const kind = `${how.delegate} ${how.hands}` as Kind;
    const warm = files.warm[kind]!;
    let die = () => {};
    const one: Made = {
      kind,
      closed: false,
      looks: 0,
      ready: warm === "fails" ? Promise.reject(new Error("no")) : Promise.resolve(warm),
      lost: new Promise<void>((done) => (die = done)),
      die: () => die(),
      look() {
        this.looks++;
        const hand = { points: new Float32Array(63), shape: new Float32Array(63) };
        const hands = [{ ...hand, right: true, score: 1 }];
        return Promise.resolve({ hands, took: files.live[kind]! } as Seen);
      },
      close() {
        this.closed = true;
      },
    };
    one.ready.catch(() => undefined);
    files.made.push(one);
    return one;
  },
}));

const of = (kind: Kind) => made.find((one) => one.kind === kind);
const frame = { clone: () => ({}) } as unknown as VideoFrame;
/** Lets everything that waits for something already there go on. */
const rest = () => new Promise((done) => setTimeout(done, 0));

async function open(warm: Record<Kind, number | "fails">, live: Partial<Record<Kind, number>>) {
  Object.assign(files.warm, warm);
  Object.assign(files.live, { "CPU 1": 40, "GPU 2": 20, "CPU 2": 50 }, live);
  const trackers = openTrackers("/files/");
  await trackers.settled;
  await rest();
  let time = 0;
  const look = async (times = 1) => {
    let seen: Seen | undefined;
    for (let i = 0; i < times; i++) seen = await trackers.look(frame, (time += 100), false);
    await rest();
    return seen!;
  };
  return { trackers, look };
}

describe("which tracker looks for the hand", () => {
  beforeEach(() => {
    made.length = 0;
    vi.stubGlobal("ImageBitmap", class {});
  });

  it("is the one on the graphics card as soon as that is ready and quick", async () => {
    const { look } = await open({ "CPU 1": 30, "GPU 2": 15, "CPU 2": 40 }, {});
    expect(of("CPU 1")!.closed).toBe(true);
    await look(3);
    expect(of("GPU 2")!.looks).toBe(3);
    expect(of("CPU 2")).toBeUndefined();
  });

  it("is that one too when it was only slow while the page was busy", async () => {
    const { look } = await open({ "CPU 1": 30, "GPU 2": 90, "CPU 2": 40 }, { "GPU 2": 22 });
    expect(of("CPU 1")!.closed).toBe(false);
    await look(20);
    expect(of("GPU 2")!.looks).toBe(20);
    expect(of("CPU 1")!.closed).toBe(true);
  });

  it("is the one on the processor where the graphics card is no faster, with another one for the second hand", async () => {
    const { look } = await open({ "CPU 1": 30, "GPU 2": 90, "CPU 2": 40 }, { "GPU 2": 120 });
    await look(20);
    expect(of("GPU 2")!.closed).toBe(true);
    expect(of("CPU 1")!.closed).toBe(false);
    const before = of("CPU 1")!.looks;
    const seen = [await look(), await look(), await look(), await look()];
    expect(of("CPU 1")!.looks).toBe(before + 4);
    expect(of("CPU 2")!.looks).toBeGreaterThan(0);
    // what the second one finds comes with the next picture
    expect(seen.some(({ beside }) => beside?.hands.length)).toBe(true);
  });

  it.each([["fails" as const], [900]])("is not one on a graphics card that %s", async (warm) => {
    const { look } = await open({ "CPU 1": 30, "GPU 2": warm, "CPU 2": 40 }, {});
    await look(3);
    expect(of("GPU 2")!.closed || of("GPU 2")!.looks === 0).toBe(true);
    expect(of("CPU 1")!.looks).toBe(3);
    expect(of("CPU 2")).toBeDefined();
  });

  it("is the other one when one dies on trial, and none when the last one dies", async () => {
    const { trackers, look } = await open(
      { "CPU 1": 30, "GPU 2": 90, "CPU 2": 40 },
      { "GPU 2": 22 },
    );
    await look(5);
    const lost = vi.fn();
    void trackers.lost.then(lost);
    of("GPU 2")!.die();
    await rest();
    await look();
    expect(of("CPU 1")!.looks).toBe(1);
    expect(lost).not.toHaveBeenCalled();
    of("CPU 1")!.die();
    await rest();
    expect(lost).toHaveBeenCalled();
  });

  it("closes all of them with the page", async () => {
    const { trackers } = await open({ "CPU 1": 30, "GPU 2": 90, "CPU 2": 40 }, {});
    trackers.close();
    expect(made.every(({ closed }) => closed)).toBe(true);
  });
});
