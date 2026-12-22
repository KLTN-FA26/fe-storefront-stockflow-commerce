import type { LandingAssetId } from "../data/landing-assets";

/**
 * The journey as a film: the places the camera stands at, in order, how it goes from each to the next, and how long
 * that takes. The scroll does not drag the film along; it only says at which place the camera should be. The way
 * there is then played at its own pace (player.ts), so whatever a wheel or a hand does, the film only ever
 * stops at a composed place, and what belongs to one place has left before the next one is named.
 *
 * Pure figures and rules, so the tests can read them.
 */

/** What the camera does on its way into a place that the film draws (film.ts). */
export type Move =
  | { kind: "turn"; way: "left" | "right" | "up" | "down"; gap: number; settle?: number }
  | { kind: "track"; way: "left" | "right" }
  /** Goes up to one thing in the picture, which is the thing at `that` in the next one, `closer` times larger. */
  | { kind: "push"; at: readonly [number, number]; that: readonly [number, number]; closer: number }
  /** Over the cup on the sill and out through the window, up to the press behind it. */
  | { kind: "through" }
  /** Down from the sky in one go, by way of a second picture taken lower. */
  | { kind: "descend" };

export interface Place {
  id: string;
  /** The stage of the order it belongs to, 1 to 5; 0 is the opening screen. */
  step: 0 | 1 | 2 | 3 | 4 | 5;
  /** Seconds the camera is on its way here, and how long what then happens here takes. */
  way: number;
  beat: number;
  /** The picture, when the film draws it; the other places are pictures of their own in the page. */
  shot?: LandingAssetId;
  move?: Move;
  /** Which part of a picture taller than the window stays in it: 0 its top, 1 its foot. */
  keep?: number;
  /** A place that is no stage of its own says in a few words what is seen there. */
  note?: {
    /** In the lines it is set in. */
    title: readonly string[];
    text: string;
    /** Where the picture is quiet: at the foot of its left side, or right of its middle. */
    stands?: "right";
  };
}

export const PLACES: readonly Place[] = [
  { id: "counter", step: 0, way: 0, beat: 0 },
  { id: "design", step: 1, way: 1.9, beat: 0.55 },
  { id: "flat", step: 1, way: 0, beat: 1.5 },
  { id: "quote", step: 2, way: 1.4, beat: 1.25 },
  { id: "signed", step: 2, way: 0, beat: 1.5 },
  { id: "plan", step: 2, way: 0, beat: 1.35 },
  { id: "proof", step: 3, way: 1.4, beat: 0, shot: "P7", keep: 0.45 },
  {
    id: "window",
    step: 3,
    way: 1.5,
    beat: 0,
    shot: "S1",
    keep: 0.66,
    move: { kind: "turn", way: "up", gap: 0.05 },
    note: {
      title: ["Bạn duyệt mẫu, xưởng chạy máy"],
      text: "Mẫu bạn đã duyệt là bản xưởng dùng để in cả đơn.",
      stands: "right",
    },
  },
  {
    id: "press",
    step: 3,
    way: 2.5,
    beat: 0,
    shot: "S2",
    keep: 0.42,
    move: { kind: "through" },
    note: {
      title: ["In khi giấy còn phẳng"],
      text: "Giấy chạy từ cuộn qua từng cụm in, mỗi cụm một màu.",
    },
  },
  {
    id: "blanks",
    step: 3,
    way: 1.6,
    beat: 0,
    shot: "S3",
    move: { kind: "track", way: "right" },
    note: {
      title: ["Cắt thành", "phôi hình quạt"],
      text: "Đây là thân ly trải phẳng, mang bản in của bạn.",
    },
  },
  {
    id: "former",
    step: 3,
    way: 1.5,
    beat: 0,
    shot: "S4",
    keep: 0.24,
    move: { kind: "turn", way: "up", gap: 0.04 },
    note: {
      title: ["Cuốn phôi thành ly"],
      text: "Máy dán mép thân, gắn đáy rồi cuốn miệng ly.",
    },
  },
  {
    id: "packing",
    step: 3,
    way: 1.7,
    beat: 0,
    shot: "S5",
    move: { kind: "track", way: "right" },
    note: {
      title: ["Xếp chồng, bọc túi, vào thùng"],
      text: "Ly theo ống ra khay, thành chồng rồi mới đóng thùng.",
    },
  },
  {
    id: "cartons",
    step: 4,
    way: 1.9,
    beat: 0.75,
    shot: "P9",
    move: { kind: "push", at: [0.855, 0.5], that: [0.44, 0.47], closer: 1.8 },
  },
  {
    id: "aisle",
    step: 4,
    way: 1.6,
    beat: 0,
    shot: "S6",
    move: { kind: "turn", way: "left", gap: 0.05 },
    note: {
      title: ["Cất lên kệ"],
      text: "Mỗi thùng có một chỗ trên kệ, quét mã là biết ở đâu.",
    },
  },
  {
    id: "racks",
    step: 4,
    way: 1.7,
    beat: 0,
    shot: "S7",
    move: { kind: "turn", way: "up", gap: 0.12, settle: 1.14 },
    note: {
      title: ["Kho nhìn từ trên xuống"],
      text: "Hàng của bạn nằm trên kệ tới ngày giao.",
    },
  },
  {
    id: "staging",
    step: 4,
    way: 1.7,
    beat: 0,
    shot: "S9",
    keep: 0.4,
    move: { kind: "track", way: "left" },
    note: {
      title: ["Gom hàng theo đợt giao"],
      text: "Thùng của một đợt được đưa về khu chờ xuất, cạnh cửa.",
    },
  },
  {
    id: "loading",
    step: 5,
    way: 1.8,
    beat: 0,
    shot: "S10",
    move: { kind: "push", at: [0.537, 0.215], that: [0.56, 0.36], closer: 1.8 },
    note: {
      title: ["Bốc hàng lên xe"],
      text: "Thùng lên xe còn nguyên niêm phong và nhãn.",
    },
  },
  {
    id: "sky",
    step: 5,
    way: 2.2,
    beat: 0,
    shot: "S8B",
    keep: 0.6,
    move: { kind: "turn", way: "up", gap: 0.16, settle: 1.25 },
    note: {
      title: ["Xe đi thẳng từ kho"],
      text: "Tới địa chỉ ghi trong hợp đồng, theo từng đợt giao.",
      stands: "right",
    },
  },
  { id: "dock", step: 5, way: 3, beat: 0.9, shot: "P5", keep: 0.37, move: { kind: "descend" } },
  { id: "away", step: 5, way: 0, beat: 2.6 },
];

/** The camera sets off a moment after the words of the place it leaves have begun to go. */
export const SETS_OFF = 0.12;

/** The second at which each place is reached and everything on it stands. */
export const ARRIVES: readonly number[] = PLACES.reduce<number[]>(
  (times, place, index) => [
    ...times,
    index === 0 ? 0 : times[index - 1]! + (place.way ? SETS_OFF + place.way : 0) + place.beat,
  ],
  [],
);
export const FILM_LENGTH = ARRIVES.at(-1)!;

export const placeAt = (id: string) => {
  const index = PLACES.findIndex((place) => place.id === id);
  const place = PLACES[index]!;
  const arrives = ARRIVES[index]!;
  const leaves = index === 0 ? 0 : ARRIVES[index - 1]!;
  return {
    index,
    /** When the place before it is left, when the camera is there, and when all of it stands. */
    leaves,
    from: leaves + SETS_OFF,
    there: place.way ? leaves + SETS_OFF + place.way : leaves,
    arrives,
  };
};

/** How much scrolling, in screens, belongs to a place: about three notches of a wheel; the opening gives way sooner. */
const ROOM = PLACES.map((place) => (place.id === "counter" ? 0.2 : 0.4));
/** Where along the scroll each place begins, and where the last one ends. */
export const ZONES: readonly number[] = ROOM.reduce<number[]>(
  (starts, room) => [...starts, starts.at(-1)! + room],
  [0],
);
/** After the last place the dock sinks into the dark the next section opens on. */
export const JOURNEY_EXIT = 0.4;
export const JOURNEY_SPAN = ZONES.at(-1)! + JOURNEY_EXIT;

/** A little way back over a place's beginning before the camera turns round, so a trembling hand moves nothing. */
const GIVE = 0.08;

/** The place the scroll asks for, given the one it asked for last. */
export function placeFor(scrolled: number, last: number): number {
  let index = 0;
  while (index < PLACES.length - 1 && scrolled >= ZONES[index + 1]!) index += 1;
  return index === last - 1 && scrolled > ZONES[last]! - GIVE ? last : index;
}

/** How far the scroll is through a place's own room, 0 to 1: the camera leans in by it while it stands there. */
export const leanAt = (scrolled: number, index: number) =>
  Math.min(1, Math.max(0, (scrolled - ZONES[index]!) / (ZONES[index + 1]! - ZONES[index]!)));

/** The stage told at a moment of the film: it changes while the camera is fastest and the old picture leaves. */
export function stepAt(now: number): number {
  let index = 0;
  while (index < PLACES.length - 1) {
    const next = placeAt(PLACES[index + 1]!.id);
    const changes = PLACES[index + 1]!.way
      ? next.from + PLACES[index + 1]!.way * 0.56
      : next.arrives;
    if (now < changes) break;
    index += 1;
  }
  return PLACES[index]!.step;
}

/** Sets off like a camera on a head, comes to rest a good deal softer; both ends stand still. */
export const eased = (p: number) => {
  const soft = p * p * (3 - 2 * p);
  const softer = p * p * p * (p * (p * 6 - 15) + 10);
  return soft + (softer - soft) * p;
};

/** How fast that goes at `p`, for what the shutter takes in. */
export const speedAt = (p: number) =>
  Math.max(0, (eased(Math.min(1, p + 0.004)) - eased(Math.max(0, p - 0.004))) / 0.008);
