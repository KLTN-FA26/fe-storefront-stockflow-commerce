import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { Holder } from "../engine/holder";
import { turned } from "../engine/steady";

import { handOf, LENS, seen, UPTURNED } from "./made-up-hand";
import { bag, bowl, box, cup } from "./shop-things";

import type { SeenHand } from "../engine/hand";
import type { Drawn } from "../engine/stage";

const [Y, Z] = [new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
/** A hand as it is round a cup: the thumb up, the palm to the left and the fingers bent towards the viewer. */
const ROUND = new Quaternion()
  .setFromAxisAngle(Z, Math.PI / 2)
  .premultiply(new Quaternion().setFromAxisAngle(Y, -Math.PI / 2 - 0.2));
const PLACE = new Vector3(0, 0, -420);
const at = (x = 0, turn = ROUND) => seen(handOf(0), turn, new Vector3(x, 0, -420));
/** One held out flat with its palm up, and tipped by this much. */
const flat = (tipped = new Vector3()) =>
  seen(handOf(1), turned(UPTURNED.clone(), tipped), new Vector3(0, -60, -480));
const PICTURE = 1000 / 30;

/** Shows the holder this many pictures of these hands, or of none; `lost` are hands that only their skin still shows. */
function show(
  holder: Holder,
  from: number,
  pictures: number,
  hands: readonly SeenHand[] = [at()],
  lost?: readonly SeenHand[],
) {
  let now = from;
  let drawn = holder.drawn(from);
  for (let i = 0; i < pictures; i++) {
    now = from + i * PICTURE;
    holder.see(hands, LENS, now, undefined, lost);
    drawn = holder.drawn(now);
  }
  return { now: now + PICTURE, drawn };
}
const upOf = (turn: Quaternion) => Y.clone().applyQuaternion(turn);

describe("a thing in the hand, from picture to picture", () => {
  it("comes softly once the hand is sure, and blinks over a short loss of it", () => {
    const holder = new Holder();
    holder.take(cup);
    const first = show(holder, 0, 2);
    expect(first.drawn.show).toBe(0);
    const there = show(holder, first.now, 30);
    expect(there.drawn.show).toBe(1);
    expect(holder.holding).toBe(true);
    // its skin is still where it was
    const blink = show(holder, there.now, 5, [], [at()]);
    expect(blink.drawn.show).toBe(1);
    const fading = show(holder, blink.now, 4, [], [at()]);
    expect(fading.drawn.show).toBeGreaterThan(0);
    expect(fading.drawn.show).toBeLessThan(1);
    expect(show(holder, fading.now, 40, []).drawn.show).toBe(0);
  });

  it("is gone at once with a hand of which nothing is left", () => {
    const holder = new Holder();
    holder.take(cup);
    const { now } = show(holder, 0, 30);
    expect(show(holder, now, 8, []).drawn.show).toBeLessThan(0.05);
  });

  it("waits for a hand that is still being raised", () => {
    const holder = new Holder();
    holder.take(cup);
    let now = 0;
    // half a metre a second
    for (let i = 0; i < 15; i++, now += PICTURE) {
      holder.see([seen(handOf(0), ROUND, new Vector3(0, -250 + 17 * i, -420))], LENS, now);
      expect(holder.drawn(now).show).toBe(0);
    }
    expect(show(holder, now, 20).drawn.show).toBeGreaterThan(0.9);
  });

  it("stands upright with its front to the viewer when it is taken up, whatever the hand does", () => {
    for (const lean of [-0.35, 0, 0.35]) {
      const holder = new Holder();
      holder.take(cup);
      const { drawn } = show(holder, 0, 12, [
        at(0, turned(ROUND.clone(), new Vector3(0, 0, lean))),
      ]);
      expect(upOf(drawn.at.turn).y).toBeGreaterThan(0.999);
      expect(Z.clone().applyQuaternion(drawn.at.turn).z).toBeGreaterThan(0.99);
    }
  });

  it("shows the side at first that it is asked to", () => {
    const holder = new Holder();
    holder.take(cup, -Math.PI / 2);
    const { drawn } = show(holder, 0, 12);
    // what is on its right has come to the front
    expect(new Vector3(1, 0, 0).applyQuaternion(drawn.at.turn).z).toBeGreaterThan(0.99);
  });

  it("does so, too, where a busy computer is so late that the hand has it at once", () => {
    const holder = new Holder();
    holder.take(bag);
    const { now } = show(holder, 0, 30);
    holder.take(cup);
    const late = show(holder, now + 900, 1);
    const { turn } = show(holder, late.now, 3).drawn.at;
    expect(upOf(turn).y).toBeGreaterThan(0.995);
    expect(Z.clone().applyQuaternion(turn).z).toBeGreaterThan(0.95);
  });

  it("tips with the hand that holds it", () => {
    const holder = new Holder();
    holder.take(cup);
    let { now } = show(holder, 0, 30);
    let turn = ROUND.clone();
    let { drawn } = show(holder, now, 1);
    for (let i = 0; i < 18; i++, now += PICTURE) {
      turn = turned(turn, new Vector3(0, 0, 0.05));
      holder.see([at(0, turn)], LENS, now);
      drawn = holder.drawn(now);
    }
    const tipped = Math.acos(upOf(drawn.at.turn).y);
    expect(tipped).toBeGreaterThan(0.6);
    expect(tipped).toBeLessThan(1);
  });

  it("keeps the hand it has when the tracker takes left for right for a moment", () => {
    const holder = new Holder();
    holder.take(cup);
    const { now, drawn } = show(holder, 0, 30);
    const swapped = show(holder, now, 3, [{ ...at(), right: false }]);
    expect(swapped.drawn.at.position.distanceTo(drawn.at.position)).toBeLessThan(15);
    expect(swapped.drawn.show).toBe(1);
  });

  it("falls out of a hand that opens, unless it stands on its palm", () => {
    const holder = new Holder();
    holder.take(cup);
    const { now } = show(holder, 0, 30);
    const open = seen(handOf(1), ROUND, PLACE);
    expect(show(holder, now, 40, [open]).drawn.show).toBeLessThan(0.05);
    const other = new Holder();
    other.take(cup);
    expect(show(other, 0, 30, [flat()]).drawn.show).toBe(1);
  });
});

describe("what is carried on the palm", () => {
  it.each([[bowl], [box]])("comes only when the palm is turned up: %#", (thing) => {
    const holder = new Holder();
    holder.take(thing);
    const { now, drawn } = show(holder, 0, 40);
    expect(drawn.show).toBe(0);
    const up = show(holder, now, 40, [flat()]);
    expect(up.drawn.show).toBe(1);
    // it stands on the hand, over its middle
    const off = up.drawn.at.position.clone().sub(new Vector3(0, -60, -480));
    expect(off.y).toBeGreaterThan(5);
    expect(off.y).toBeLessThan(32);
    expect(Math.hypot(off.x, off.z)).toBeLessThan(50);
    expect(show(holder, up.now, 30).drawn.show).toBeLessThan(0.05);
  });

  it("stands as it should, too, where the tracker takes a left hand held out to the viewer for a right one", () => {
    const toViewer = UPTURNED.clone().premultiply(new Quaternion().setFromAxisAngle(Y, Math.PI));
    const held = seen(handOf(1), toViewer, new Vector3(0, -60, -480));
    const [told, mistaken] = [true, false].map((right) => {
      const holder = new Holder();
      holder.take(bowl);
      return show(holder, 0, 40, [{ ...held, right }]).drawn;
    }) as [Drawn, Drawn];
    expect(mistaken.show).toBe(1);
    expect(mistaken.at.position.distanceTo(told.at.position)).toBeLessThan(1);
    expect(mistaken.at.turn.angleTo(told.at.turn)).toBeLessThan(0.01);
  });

  it("leans little with a hand that slopes, and more with one that is tilted", () => {
    const leanOn = (tipped: number) => {
      const holder = new Holder();
      holder.take(bowl);
      const { now, drawn } = show(holder, 0, 30, [flat()]);
      expect(upOf(drawn.at.turn).y).toBeGreaterThan(0.99);
      const then = show(holder, now, 60, [flat(new Vector3(0, 0, tipped))]);
      return Math.acos(upOf(then.drawn.at.turn).y);
    };
    expect(leanOn(0.2)).toBeLessThan(0.09);
    expect(leanOn(0.35)).toBeGreaterThan(0.08);
    expect(leanOn(0.6)).toBeGreaterThan(0.2);
    expect(leanOn(0.6)).toBeLessThan(0.42);
  });
});

describe("a bag by its cords", () => {
  it("hangs straight down whatever way the hand is turned", () => {
    for (const lean of [-0.4, 0, 0.4]) {
      const holder = new Holder();
      holder.take(bag);
      const { drawn } = show(holder, 0, 60, [
        at(0, turned(ROUND.clone(), new Vector3(0, 0, lean))),
      ]);
      expect(upOf(drawn.at.turn).y).toBeGreaterThan(0.99);
      expect(drawn.at.position.y).toBeLessThan(-250);
    }
  });

  it("is said to hang too low when its middle is under the picture, and only then", () => {
    const holder = new Holder();
    holder.take(bag);
    const { now } = show(holder, 0, 60);
    expect(holder.low).toBe(true);
    const high = seen(handOf(0), ROUND, new Vector3(0, 230, -760));
    show(holder, now, 60, [high]);
    expect(holder.low).toBe(false);
  });
});

describe("the other hand", () => {
  it("turns the thing by a stroke, and lets it run out", () => {
    const holder = new Holder();
    holder.take(bowl);
    let { now } = show(holder, 0, 20, [flat()]);
    const other = handOf(0.8);
    for (let i = 0; i < 12; i++, now += PICTURE) {
      // the forefinger goes from left to right in front of the bowl
      const place = new Vector3(-60 + i * 9, 10, -330).sub(other[8]!);
      holder.see([flat(), seen(other, new Quaternion(), place)], LENS, now);
      holder.drawn(now);
    }
    const stroked = holder.spin.angle;
    expect(stroked).toBeGreaterThan(0.3);
    show(holder, now, 20, [flat()]);
    expect(holder.spin.angle).toBeGreaterThan(stroked);
  });
});
