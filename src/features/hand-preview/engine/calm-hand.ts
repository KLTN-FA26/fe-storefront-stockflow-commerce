import { Quaternion, Vector3 } from "three";

import { fromPicture, JOINTS, limbsOf, toPicture, type Lens, type SeenHand } from "./hand";
import { motionOf, motionOfBlur } from "./motion";
import { HandPoser, type HandPose } from "./pose";
import { SteadyVector, turned } from "./steady";
import { SteadyPose } from "./steady-pose";
import { besides, type Told } from "./two-hands";
import { smooth } from "./upright";

import type { Flow } from "./flow";

/** How much more the tracker errs with a hand that the other one covers altogether. */
const HAZE = 12;
/** How far the tracker errs in a hand's distance against what its bones leave open, at full score, and how much more without. */
const SURE = 0.4;
const UNSURE = 4.8;
/** Of the parts of a hand that reach out of the picture the tracker only guesses: from which share of it on that matters. */
const CUT_OFF = { little: 0.1, much: 0.35 } as const;

/** Where the hand is in space, from picture to picture, without the tracker's tremble. */
export class CalmHand {
  /** What was last found. */
  pose: HandPose | undefined;
  /** Whether the hand is measured without what was known of it. */
  anew = true;
  /** From 1 for a hand that is all in the picture to 0 for one whose slope is anyone's guess. */
  whole = 1;
  private readonly poser = new HandPoser();
  private readonly steady = new SteadyPose();
  private readonly pixels = Array.from(
    { length: JOINTS },
    () => new SteadyVector({ noise: 1.2, rest: 0.3, move: 0.96 }),
  );
  private readonly bent = Array.from({ length: JOINTS }, () => new Vector3());

  /** What was known of the hand is not so. */
  forget() {
    this.poser.lose();
    this.forgetPlace();
  }

  /** The hand is somewhere else than it was. */
  forgetPlace() {
    this.anew = true;
    this.steady.forget();
  }

  /** Its points are not near where they were. */
  forgetPixels() {
    this.pixels.forEach((one) => one.forget());
  }

  /**
   * The hand of this picture by itself.
   * @param size The person's hand against an adult's.
   * @param free Whether it need not be near where it was, for nothing that could leap is shown.
   */
  find(hand: SeenHand, lens: Lens, size: number, dt: number, flat: boolean, free: boolean) {
    return this.poser.pose(hand, lens, size, dt, flat, free);
  }

  /** How far it is turned from where it was, radians. */
  off({ palm }: HandPose): number {
    return this.steady.off(palm);
  }

  /**
   * Takes the tremble out of the hand; its points stay on their pixels.
   * @param seen Whether it was there in the picture before.
   */
  see(raw: HandPose, hand: SeenHand, lens: Lens, dt: number, told: Told, seen: boolean): HandPose {
    // the tracker guesses at what the other hand covers
    const haze = 1 + HAZE * told.over;
    const flow = told.other && told.over ? besides(hand.flow, told.other.hand) : hand.flow;
    const about = this.steady.position;
    const limbs = this.pose && limbsOf(this.pose.points, this.pose.scale);
    const motion =
      flow && limbs && this.steady.ready ? motionOf(flow, limbs, about, lens) : undefined;
    /** Where the hand's motion took a point of it. */
    const spun = motion && turned(new Quaternion(), motion.turn);
    const from = about.clone();
    const gone = (p: Vector3) =>
      p.clone().sub(from).applyQuaternion(spun!).add(from).add(motion!.shift);
    const before = this.pose?.points.map((p) => (motion ? gone(p) : undefined));
    // a tracker that is not sure of a hand errs most in how far away it is
    const unsure = raw.unsure * (SURE + UNSURE * Math.max(0, 1 - hand.score));
    const palm = this.steady.step(raw.palm, dt, lens.focal, unsure, motion, haze);

    const share = this.anew ? 1 : (1 - Math.exp(-dt / 0.09)) / haze;
    this.whole = 1 - smooth(beyond(hand, lens), CUT_OFF.little, CUT_OFF.much);
    const point = new Vector3();
    const points = raw.local.map((p, i) => {
      const bent = this.bent[i]!.lerp(p, share);
      const away = -point.copy(bent).applyQuaternion(palm.turn).add(palm.position).z;
      const at = new Vector3(hand.points[2 * i]!, hand.points[2 * i + 1]!, 0);
      const carried = before?.[i] && new Vector3(...toPicture(before[i]!, lens), 0);
      if (seen) at.lerp(carried ?? this.pixels[i]!.value, 1 - 1 / haze);
      const pixel = this.pixels[i]!.step(at, dt, carried);
      return fromPicture(pixel.x, pixel.y, Math.max(away, 60), lens);
    });
    this.anew = false;
    this.pose = { ...raw, palm, points, local: this.bent.map((p) => p.clone()) };
    return this.pose;
  }

  /** The hand is not found for a moment: it goes as its skin does, or else on the way it went. */
  coast(lens: Lens, dt: number, flow?: Flow): HandPose {
    const { palm, points, scale } = this.pose!;
    const motion = flow && motionOfBlur(flow, limbsOf(points, scale), this.steady.position, lens);
    const next = this.steady.coast(dt, motion);
    const step = next.turn.clone().multiply(palm.turn.clone().invert());
    const gone = points.map((p) =>
      p.clone().sub(palm.position).applyQuaternion(step).add(next.position),
    );
    gone.forEach((p, i) => this.pixels[i]!.reset(new Vector3(...toPicture(p, lens), 0)));
    this.pose = { ...this.pose!, palm: next, points: gone };
    return this.pose;
  }
}

/** Which share of the hand's points lies out of the picture. */
function beyond({ points }: SeenHand, { width, height }: Lens): number {
  let out = 0;
  for (let i = 0; i < JOINTS; i++) {
    const [x, y] = [points[2 * i]!, points[2 * i + 1]!];
    if (Math.min(x, width - x, y, height - y) < 0) out++;
  }
  return out / JOINTS;
}
