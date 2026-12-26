import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { Presence, SETTLE } from "../engine/presence";
import { Slide } from "../engine/slide";

const DT = 1 / 30;

/** So many pictures of a hand that goes so many millimetres from one to the next. */
function show(one: Presence, pictures: number, way = 1, slips = 0) {
  let anew = false;
  for (let i = 0; i < pictures; i++) {
    anew = one.see(one.seenFor ? way : undefined, slips, DT) || anew;
    one.step(DT);
  }
  return anew;
}

describe("whether the thing is there", () => {
  it("comes when the hand has come to rest, and is not switched on", () => {
    const one = new Presence();
    show(one, SETTLE - 1);
    expect(one.show).toBe(0);
    show(one, 6);
    expect(one.show).toBeGreaterThan(0.1);
    expect(one.show).toBeLessThan(0.95);
    show(one, 30);
    expect(one.show).toBe(1);
  });

  it("waits for a hand that is still going, but not for ever", () => {
    const one = new Presence();
    show(one, 18, 20);
    expect(one.show).toBe(0);
    show(one, 30, 20);
    expect(one.show).toBeGreaterThan(0.9);
  });

  it("waits, too, for a hand that is still being turned over to hold it", () => {
    const one = new Presence();
    show(one, 60, 20, 1);
    show(one, 14, 20);
    expect(one.show).toBe(0);
    show(one, 8);
    expect(one.show).toBeGreaterThan(0.1);
  });

  it("goes when the hand can hold nothing any more, and is then taken up anew", () => {
    const one = new Presence();
    show(one, 40);
    // one picture that looks like it is a mistake
    show(one, 1, 1, 1);
    expect(one.show).toBeGreaterThan(0.95);
    expect(show(one, 40, 1, 1)).toBe(true);
    expect(one.show).toBe(0);
    expect(one.heldFor).toBe(0);
    show(one, 40);
    expect(one.show).toBe(1);
  });

  it("stays where a busy computer left pictures out and the one after them looks odd", () => {
    const one = new Presence();
    show(one, 40);
    one.see(1, 1, 0.6, 0.07);
    one.step(0.1);
    expect(one.show).toBe(1);
  });

  it("goes faster from where there is nothing left to hold it", () => {
    const after = (left: boolean) => {
      const one = new Presence();
      show(one, 40);
      one.lose(left);
      for (let i = 0; i < 3; i++) one.step(DT);
      return one.show;
    };
    expect(after(true)).toBeLessThan(0.5 * after(false));
  });

  it("goes from one place in the hand and comes again in another", () => {
    const one = new Presence();
    show(one, 40);
    let pictures = 0;
    while (one.leave() && pictures < 30) {
      show(one, 1);
      pictures++;
    }
    expect(pictures).toBeGreaterThan(2);
    expect(pictures).toBeLessThan(12);
    one.come(0.25);
    show(one, 7);
    expect(one.show).toBe(0);
    show(one, 30);
    expect(one.show).toBeGreaterThan(0.95);
  });
});

describe("a thing that belongs elsewhere in the hand", () => {
  it("goes there softly, and is there after a moment", () => {
    const slide = new Slide();
    const [from, to] = [
      { position: new Vector3(0, 0, -400), turn: new Quaternion() },
      {
        position: new Vector3(40, 10, -420),
        turn: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.8),
      },
    ];
    expect(slide.step(to, DT)).toBe(to);
    slide.start(from, to);
    let last = from;
    let most = 0;
    for (let i = 0; i < 14; i++) {
      const now = slide.step(to, DT);
      most = Math.max(most, now.position.distanceTo(last.position));
      last = now;
    }
    expect(last).toBe(to);
    // no more than an eighth of the way more than an even pace would need
    expect(most).toBeLessThan((from.position.distanceTo(to.position) * 1.6) / 12);
  });
});
