import { flowOf, greysOf, partRound, wayOf, type Flow, type Greys } from "./flow";

import type { SmallPicture } from "./room";

/** A hand as the tracker gives it, in the camera's own picture: x, y and z of each point one after the other. */
export type RawHand = {
  points: Float32Array;
  shape: Float32Array;
  right: boolean;
  score: number;
  /** How its skin went since the picture before, in pixels of a small copy `across` pixels wide. */
  flow?: { places: Flow; across: number } | undefined;
};

/** A hand found further off than this share of the picture is not the one from the picture before. */
const NEAR = 1 / 6;
/** Nor is one whose points lie elsewhere in the hand by this much on average, metres. */
const BENT = 0.035;
/** So much of the picture round the hands is kept, pixels. */
const ROOM = 18;
/** A hand that the tracker has lost is followed by its skin for so many pictures at most. */
const ALONE = 12;
/** That skin is believed where this share of it goes the same way but for so many pixels; else the hand slows down. */
const AGREE = 0.2;
const SAME_WAY = 2.5;
const SLOWS = 0.8;
/**
 * Where a followed hand should be there must be the colour it had: this far from it, in the middle of its points, are 2 of 100
 * hands that are there, and 95 of 100 places that a hand has left.
 */
const OTHER_COLOUR = 0.4;

type Known = {
  hand: RawHand;
  /** Where its points are on the small copy, and how far it went there since the picture before. */
  on: Float32Array;
  way: readonly [number, number];
  /** For how many pictures it has not been found, and the colours of its points when it was last. */
  alone: number;
  tint: readonly Colour[];
};
type Colour = readonly [number, number, number] | undefined;

/** How far the points of the one hand are from those of the other, each in its own hand, metres. */
export function bentOff(a: { shape: Float32Array }, b: { shape: Float32Array }): number {
  let sum = 0;
  for (let i = 0; i < a.shape.length; i += 3) {
    sum += Math.hypot(
      a.shape[i]! - b.shape[i]!,
      a.shape[i + 1]! - b.shape[i + 1]!,
      a.shape[i + 2]! - b.shape[i + 2]!,
    );
  }
  return (3 * sum) / a.shape.length;
}

/** The colour round each point: how bright it is, and the shares of red and of blue. */
function tintOf({ data, width, height }: SmallPicture, on: Float32Array): Colour[] {
  return Array.from({ length: on.length / 2 }, (_, k) => {
    const [x, y] = [Math.round(on[2 * k]!), Math.round(on[2 * k + 1]!)];
    if (x < 1 || y < 1 || x > width - 2 || y > height - 2) return undefined;
    const sum = [0, 0, 0];
    for (let i = 0; i < 27; i++) {
      const [across, down] = [((i / 3) | 0) % 3, (i / 9) | 0];
      sum[i % 3]! += data[4 * ((y + down - 1) * width + x + across - 1) + (i % 3)]!;
    }
    const all = sum[0]! + sum[1]! + sum[2]! + 200;
    return [Math.log(all), sum[0]! / all, sum[2]! / all] as const;
  });
}

/** How far the colours of a hand are from those of another in the middle; shade changes how bright skin is, not its hue. */
function colourOff(a: readonly Colour[], b: readonly Colour[]): number {
  const offs = a.flatMap((p, i) => {
    const q = b[i];
    return p && q
      ? [0.5 * Math.abs(p[0] - q[0]) + 3 * (Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]))]
      : [];
  });
  return offs.sort((p, q) => p - q)[offs.length >> 1] ?? Infinity;
}

/**
 * Follows the skin of the hands from picture to picture. A hand that goes fast is a blur in which the tracker finds none,
 * but its skin can still be followed.
 */
export class Skin {
  private last: { greys: Greys; hands: Known[]; across: number } | undefined;

  /** Notes on each hand how its skin went since the picture before. @returns Hands that only their skin still shows. */
  see(small: SmallPicture, hands: readonly RawHand[]): RawHand[] {
    const { data, width, height } = small;
    const last = this.last?.across === width ? this.last : undefined;
    const now = hands.map((hand): Known => {
      const on = new Float32Array((hand.points.length / 3) * 2);
      for (let i = 0; i < on.length / 2; i++) {
        on[2 * i] = hand.points[3 * i]! * width - 0.5;
        on[2 * i + 1] = hand.points[3 * i + 1]! * height - 0.5;
      }
      return { hand, on, way: [0, 0], alone: 0, tint: tintOf(small, on) };
    });
    const off = (a: Known, b: Known) => Math.hypot(a.on[18]! - b.on[18]!, a.on[19]! - b.on[19]!);
    const near = (a: Known, b: Known) => off(a, b) <= width * NEAR;
    const lost = (last?.hands ?? []).filter(
      (one) =>
        one.alone < ALONE && !now.some((k) => near(k, one) && bentOff(k.hand, one.hand) < BENT),
    );
    if (!now.length && !lost.length) {
      this.last = undefined;
      return [];
    }
    const ahead = lost.map(({ on, way }) => on.map((v, i) => v + way[i % 2]!));
    const part = partRound(
      [...now.map(({ on }) => on), ...ahead, ...(last?.hands ?? []).map(({ on }) => on)],
      ROOM,
      width,
      height,
    );
    const greys = greysOf(data, width, part);
    for (const one of now) {
      const from = last?.hands
        .filter((k) => near(k, one))
        .sort((a, b) => off(a, one) - off(b, one))[0];
      const flow = from && flowOf(last!.greys, greys, from.on, one.on);
      if (from) one.way = [one.on[18]! - from.on[18]!, one.on[19]! - from.on[19]!];
      if (flow) one.hand.flow = { places: flow, across: width };
    }
    const followed = lost.flatMap(({ hand, on, way, alone, tint }, i): Known[] => {
      const flow = flowOf(last!.greys, greys, on, ahead[i]!);
      const told = flow && wayOf(flow, SAME_WAY);
      const sure = told && told.agree > AGREE;
      const [x, y] = sure ? told.way : [SLOWS * way[0], SLOWS * way[1]];
      const next = on.map((v, k) => v + (k % 2 ? y : x));
      if (colourOff(tint, tintOf(small, next)) > OTHER_COLOUR) return [];
      const points = hand.points.map(
        (v, k) => v + (k % 3 === 0 ? x / width : k % 3 === 1 ? y / height : 0),
      );
      const places = sure ? { places: flow!, across: width } : undefined;
      return [
        { hand: { ...hand, points, flow: places }, on: next, way: [x, y], alone: alone + 1, tint },
      ];
    });
    this.last = { greys, hands: [...now, ...followed], across: width };
    return followed.map(({ hand }) => hand);
  }
}
