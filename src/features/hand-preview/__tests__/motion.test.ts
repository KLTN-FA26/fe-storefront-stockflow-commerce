import { Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { flowOf, greysOf, partRound } from "../engine/flow";
import { fromPicture, limbsOf, toPicture } from "../engine/hand";
import { inverse, motionOf } from "../engine/motion";
import { HandPoser } from "../engine/pose";
import { turnBetween, turned } from "../engine/steady";
import { SteadyPose } from "../engine/steady-pose";
import { flowInMirror, mirrored } from "../engine/tracker";

import { chance, handOf, LENS, seen } from "./made-up-hand";

const DEG = 180 / Math.PI;
const [W, H] = [320, 180];

/** A skin with some pattern on it, brightness 0 to 255. */
const skin = (x: number, y: number) =>
  140 +
  13 * Math.sin(x / 3.1 + y / 7) +
  13 * Math.sin(y / 2.7 - x / 11) +
  20 * Math.sin((x + 2 * y) / 23);
const picture = (of: (x: number, y: number) => number, points: Float32Array) =>
  greysOf(
    Uint8ClampedArray.from({ length: 4 * W * H }, (_, i) =>
      of(Math.floor(i / 4) % W, Math.floor(i / 4 / W)),
    ),
    W,
    partRound([points], 18, W, H),
  );

describe("the skin's own motion", () => {
  it("is read to a fraction of a pixel", () => {
    const hand = seen(handOf(0.6), new Quaternion(), new Vector3(0, 20, -420));
    const small = hand.points.map((v) => v / 4 - 0.5);
    // the tracker's points tremble: they say only about where to look
    const now = small.map((v, i) => v + (i % 2 ? -1.4 : 2.3) + (i % 3) - 1);
    const there = picture((x, y) => skin(x - 2.3, y + 1.4), small);
    const flow = flowOf(picture(skin, small), there, small, now)!;
    expect(flow.length / 4).toBeGreaterThan(40);
    for (let i = 0; i < flow.length; i += 4) {
      expect(flow[i + 2]).toBeCloseTo(2.3, 0);
      expect(flow[i + 3]).toBeCloseTo(-1.4, 0);
    }
  });

  it("is the same motion in the mirror as the points of the hand make", () => {
    const [x, y, dx, dy] = [100, 60, 5, -3];
    const flipped = flowInMirror(Float32Array.of(x, y, dx, dy), W, LENS.width);
    const at = (px: number, py: number) => {
      const points = new Float32Array(63);
      points.set([(px + 0.5) / W, (py + 0.5) / H]);
      return mirrored({ points, shape: points, right: true, score: 1 }, LENS.width, LENS.height)
        .points;
    };
    const [before, after] = [at(x, y), at(x + dx, y + dy)];
    expect(flipped[0]).toBeCloseTo(before[0]!, 3);
    expect(flipped[1]).toBeCloseTo(before[1]!, 3);
    expect(flipped[2]).toBeCloseTo(after[0]! - before[0]!, 3);
    expect(flipped[3]).toBeCloseTo(after[1]! - before[1]!, 3);
  });
});

describe("the hand's motion in space", () => {
  const pose = new HandPoser().pose(
    seen(
      handOf(0.2),
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.7),
      new Vector3(60, 0, -420),
    ),
    LENS,
    1,
    0.033,
  );
  const limbs = limbsOf(pose.points, 1);
  const about = pose.palm.position;

  /** What the places of the skin do when the hand goes like this. */
  const flowFor = (turn: Vector3, shift: Vector3, normal: () => number) => {
    const q = turned(new Quaternion(), turn);
    const flow: number[] = [];
    limbs.slice(0, 24).forEach(({ from, to, fromRadius }, i) => {
      for (const t of [0.2, 0.5, 0.8]) {
        const p = from.clone().lerp(to, t);
        p.z += fromRadius;
        const [x, y] = toPicture(p, LENS);
        const [u, v] = toPicture(p.sub(about).applyQuaternion(q).add(about).add(shift), LENS);
        // one place in eight is a stray
        const wild = (3 * i + Math.round(t * 10)) % 8 === 0 ? 10 : 0.3;
        flow.push(x, y, u - x + normal() * wild, v - y + normal() * wild);
      }
    });
    return Float32Array.from(flow);
  };

  it("is told from the skin, turn and shift by themselves, in spite of strays", () => {
    const [turn, shift] = [new Vector3(0.03, -0.04, 0.05), new Vector3(5, -3, 4)];
    const motion = motionOf(flowFor(turn, shift, chance()), limbs, about, LENS)!;
    const off = turnBetween(turned(new Quaternion(), turn), turned(new Quaternion(), motion.turn));
    expect(off.length() * DEG).toBeLessThan(1);
    expect(motion.shift.distanceTo(shift)).toBeLessThan(3);
  });

  it("is not told from too little", () => {
    expect(motionOf(new Float32Array(16), limbs, about, LENS)).toBeUndefined();
  });

  it("keeps a thing far stiller than the tracker, and does not drift off", () => {
    const normal = chance(11);
    const steady = new SteadyPose();
    const still = new Vector3();
    const truth = { position: about.clone(), turn: pose.palm.turn.clone() };
    const turns: number[] = [];
    let last = truth.turn;
    let now = truth;
    for (let i = 0; i < 150; i++) {
      const shaken = turned(
        truth.turn.clone(),
        new Vector3(normal(), normal(), normal()).multiplyScalar(0.05),
      );
      const place = truth.position.clone().add(new Vector3(normal(), normal(), normal() * 6));
      const motion = motionOf(flowFor(still, still, normal), limbs, about, LENS);
      now = steady.step({ position: place, turn: shaken }, 1 / 30, LENS.focal, 6, motion);
      if (i > 30) turns.push(turnBetween(last, now.turn).length() * DEG);
      last = now.turn;
    }
    turns.sort((a, b) => a - b);
    expect(turns[turns.length >> 1]).toBeLessThan(0.4);
    expect(turnBetween(truth.turn, now.turn).length() * DEG).toBeLessThan(4);
    expect(now.position.distanceTo(truth.position)).toBeLessThan(6);
  });

  it("slides a thing into its right place when the tracker sees that it was wrong", () => {
    const normal = chance(5);
    const steady = new SteadyPose();
    const still = new Vector3();
    const wrong = { position: about.clone(), turn: pose.palm.turn.clone() };
    const right = {
      position: about.clone().add(new Vector3(0, 0, 40)),
      turn: turned(wrong.turn.clone(), new Vector3(0, 1.3, 0)),
    };
    let most = 0;
    let last = wrong.turn;
    let now = wrong;
    for (let i = 0; i < 90; i++) {
      const motion = motionOf(flowFor(still, still, normal), limbs, about, LENS);
      now = steady.step(i < 30 ? wrong : right, 1 / 30, LENS.focal, 6, motion);
      most = Math.max(most, turnBetween(last, now.turn).length() * DEG);
      last = now.turn;
    }
    expect(most).toBeLessThan(35);
    expect(turnBetween(right.turn, now.turn).length() * DEG).toBeLessThan(3);
    expect(now.position.distanceTo(right.position)).toBeLessThan(4);
  });

  it("turns a matrix round", () => {
    const a = Float64Array.from({ length: 36 }, (_, i) =>
      i % 7 === 0 ? 4 : 1 / (1 + (i % 6) + Math.floor(i / 6)),
    );
    const b = inverse(a)!;
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++) {
        let sum = 0;
        for (let k = 0; k < 6; k++) sum += a[6 * i + k]! * b[6 * k + j]!;
        expect(sum).toBeCloseTo(i === j ? 1 : 0, 9);
      }
  });

  it("keeps to the lens", () => {
    const p = fromPicture(300, 500, 400, LENS);
    expect(toPicture(p, LENS)).toEqual([expect.closeTo(300, 6), expect.closeTo(500, 6)]);
  });
});
