import { Quaternion, Vector3 } from "three";

import { CalmHand } from "./calm-hand";
import { Cover } from "./cover";
import { limbsOf, toPicture, type Lens, type Limb, type SeenHand } from "./hand";
import { limbsWithBag } from "./hang";
import { OpenHand } from "./open-hand";
import { OtherHand } from "./other-hand";
import { CARRIES, Place, SLIDES } from "./place";
import { Presence, SETTLE } from "./presence";
import { readLight, SteadyLight, type SmallPicture } from "./room";
import { Side } from "./side";
import { Slide, type Stand } from "./slide";
import { Spin } from "./spin";
import { TwoHands, type HandsBeside, type Told } from "./two-hands";
import { smooth } from "./upright";

import type { HandPose } from "./pose";
import type { Drawn } from "./stage";
import type { Thing } from "./things";

/**
 * Keeps one thing in one hand, from picture to picture: which hand is meant, where it is, how it holds the thing, how
 * present the thing is. It knows nothing of cameras and canvases, so a recorded clip can be run through it as well.
 */

/**
 * A hand out of sight for this long, seconds, is only blinked over; after that the thing fades: as long as its skin can be
 * followed, where at least its colour is still there, and where nothing of it is.
 */
const PATIENCE = { followed: 0.34, there: 0.2, gone: 0.05 } as const;
/** After this long, seconds, there is no hand in the picture any more. */
const GONE = 1;
/** A bowl or a box is held on the upturned hand only: from this cosine of its slope on it comes, and from there it goes. */
const LIES = { from: 0.75, to: 0.5 } as const;
/** For how long, seconds, a hand must have hooked its fingers before a bag hangs on them that it bore on its palm. */
const HOOKED = 0.25;
/** On a busy computer pictures are left out: the one after them speaks for so many seconds, not for all that time. */
const WITNESS = 0.07;
/** A hand found turned by more than this, radians, from where it was is not where it was. */
const ELSEWHERE = 0.6;
/** A thing whose middle lies under the picture is too low to be seen: after so long, seconds, that is said, and taken back. */
const LOW = { said: 0.8, over: 0.3 } as const;
/** So far from the middle of the palm, millimetres, is what swings with a hand that turns. */
const REACH = 60;
const Y = new Vector3(0, 1, 0);

const stand = (): Stand => ({ position: new Vector3(0, 0, -500), turn: new Quaternion() });
/** How far a hand went and its fingers swung, millimetres. */
const wayBetween = (a: HandPose["palm"], b: HandPose["palm"]) =>
  a.position.distanceTo(b.position) + REACH * a.turn.angleTo(b.turn);
/** How far the palm looks up: 1 for one that is level. */
const upOf = ({ palm }: HandPose) => new Vector3(0, 0, 1).applyQuaternion(palm.turn).y;

export class Holder {
  readonly spin = new Spin();
  readonly light = new SteadyLight();
  /** The person's hand against an adult's. */
  size = 1;
  private held: { thing: Thing; place: Place } | undefined;
  private readonly hand = new CalmHand();
  private readonly side = new Side();
  private readonly cover = new Cover();
  private readonly other = new OtherHand();
  private stroked = false;
  private readonly two = new TwoHands();
  /** When the other hand was last seen, in milliseconds. */
  private besideAt = -Infinity;
  private readonly presence = new Presence();
  /** Whether the thing stands on the upturned palm, instead of being gripped or hanging. */
  private bears = false;
  /** Whether it belongs somewhere else in the hand from this picture on, and how it gets there. */
  private moves = false;
  private readonly slide = new Slide();
  /** Whether the hand is held out flat; what it bears then stands on an upturned palm. */
  private readonly open = new OpenHand();
  private at = stand();
  private before = stand();
  private limbs: Limb[] = [];
  private lens: Lens | undefined;
  private seenAt = -Infinity;
  /** When its skin at least was last followed, and whether nothing at all of it is there any more. */
  private followedAt = -Infinity;
  private left = false;
  private last = -Infinity;
  private drawnAt = -Infinity;
  /** Whether the thing hangs too low to be seen, and for how long, seconds, it has been otherwise. */
  low = false;
  private otherwise = 0;

  /** Another thing in the same hand, at first turned round its middle by this much, radians. */
  take(thing: Thing | undefined, angle = 0) {
    this.held = thing && { thing, place: new Place(thing) };
    this.takeUp();
    this.cover.forget();
    this.spin.angle = angle;
    this.spin.stop();
  }

  /** Whatever is held now is taken into the hand anew. */
  private takeUp() {
    this.held?.place.takeUp();
    this.slide.stop();
    this.presence.heldFor = 0;
    this.low = false;
  }

  get thing() {
    return this.held?.thing;
  }

  /** What was last found of the hand, for measuring. */
  get pose() {
    return this.hand.pose;
  }

  get holding() {
    return this.presence.show > 0.5;
  }

  /**
   * The hands of the camera's next picture; `time` in milliseconds.
   * @param beside What a second tracker has found.
   * @param lost Hands that were not found, but whose skin was followed.
   */
  see(
    hands: readonly SeenHand[],
    lens: Lens,
    time: number,
    beside?: HandsBeside,
    lost?: readonly SeenHand[],
  ) {
    const before = this.last;
    const dt = Math.min(Math.max((time - before) / 1000, 0), 1);
    this.last = time;
    this.lens = lens;
    const told = this.two.tell(hands, time, beside, lost);
    if (told.holding && this.held) return this.seeHand(told.holding, told, lens, dt, before);
    if (told.hidden && this.held && this.presence.seenFor) {
      // the other hand is in front of it: hand and thing are where they were
      this.seenAt = time;
      this.before = this.at;
      this.seeOther(told, lens);
    } else this.seeNone(told, lens, dt);
  }

  private seeHand(seen: SeenHand, told: Told, lens: Lens, dt: number, before: number) {
    const { presence, hand } = this;
    const blinked = this.seenAt < before;
    this.left = false;
    if (!presence.seenFor && !presence.show) {
      // the next hand is another one, or holds the thing anew
      this.side.forget();
      this.takeUp();
    }
    this.seenAt = this.last;
    const says = Math.min(dt, WITNESS);
    if (this.side.see(seen, presence.show > 0, says)) this.isOther();
    this.open.see(seen.shape, says, presence.seenFor === 0);
    // as long as nothing is shown nothing can leap: the hand is taken as it is found; and so is one that was out of sight
    const free = !presence.show || blinked;
    const { right } = this.side;
    const flat = this.open.flat || this.side.heldOut;
    const raw = hand.find({ ...seen, right }, lens, this.size, says, flat, free);
    if (free && hand.off(raw) > ELSEWHERE) this.isElsewhere();
    const { anew } = hand;
    const was = presence.seenFor ? hand.pose?.palm : undefined;
    const pose = hand.see(raw, seen, lens, dt, told, presence.seenFor > 0);
    if (anew) this.held!.place.keep(pose.palm);
    this.settle(pose);
    const way = was && wayBetween(was, pose.palm);
    if (presence.see(way, this.slips(pose), dt, says)) this.takeUp();
    this.carry(pose, dt);
    this.seeOther(told, lens);
    this.seeLow(lens, dt);
  }

  /** The hand that holds is not in the picture, or was not found in it. */
  private seeNone({ followed }: Told, lens: Lens, dt: number) {
    const time = this.last;
    if (followed?.flow) this.followedAt = time;
    this.left = !followed;
    const alone = (time - Math.max(this.seenAt, this.followedAt)) / 1000;
    const gone = alone > (followed ? PATIENCE.there : PATIENCE.gone);
    if (gone || (time - this.seenAt) / 1000 > PATIENCE.followed) this.lose();
    else if (this.held && this.presence.seenFor)
      this.carry(this.hand.coast(lens, dt, followed?.flow), dt);
  }

  /** The thing goes with the hand. */
  private carry(pose: HandPose, dt: number) {
    const { thing, place } = this.held!;
    const { bears, presence } = this;
    const { heldFor, seenFor } = presence;
    const to = place.in(pose, { bears, heldFor, known: seenFor > 1, whole: this.hand.whole }, dt);
    if (this.moves) this.slide.start(this.at, to);
    this.moves = false;
    const from = this.at;
    this.at = this.slide.step(to, dt);
    // what has only just come has not moved
    this.before = seenFor > SETTLE ? from : this.at;
    const { swing } = place;
    this.limbs =
      swing && !bears
        ? limbsWithBag(pose, this.at, thing.body, swing.high)
        : this.cover.limbs(pose, thing.body, this.at, thing.hold === "wrap" && !bears, dt);
  }

  /** The hand beside the one that holds the thing: it covers what it passes, and turns the thing where it strokes it. */
  private seeOther({ other, same }: Told, lens: Lens) {
    if (same) return;
    const at = other?.time ?? this.last;
    const dt = Math.min(Math.max((at - this.besideAt) / 1000, 0), 1);
    this.besideAt = at;
    const { body } = this.held!.thing;
    const stroke = this.other.see(other?.hand, lens, this.size, dt, this.at, body);
    if (stroke !== undefined) this.spin.push(stroke, dt);
    else if (this.stroked) this.spin.release();
    this.stroked = stroke !== undefined;
  }

  private seeLow(lens: Lens, dt: number) {
    const { position, turn } = this.at;
    const middle = new Vector3(0, this.held!.thing.body.height / 2, 0).applyQuaternion(turn);
    const low = this.holding && toPicture(middle.add(position), lens)[1] > lens.height;
    this.otherwise = low === this.low ? 0 : this.otherwise + dt;
    if (this.otherwise > (low ? LOW.said : LOW.over)) this.low = low;
  }

  /**
   * How clearly the hand holds nothing: 0 for one that holds the thing, else 1 and more. An open hand holds only what stands
   * on its palm, and a bowl or a box is held in no other way.
   */
  private slips(pose: HandPose): number {
    const up = upOf(pose);
    const { free } = this.presence;
    if (this.held!.thing.hold !== "palm")
      return this.open.grasps || up > (free ? CARRIES : SLIDES) ? 0 : 1;
    const short = (free ? LIES.from : LIES.to) - up;
    return short < 0 ? 0 : 1 + 3 * smooth(short, 0, 0.5);
  }

  /** The hand is out of sight; as long as the thing has not faded it may still be found again. */
  private lose() {
    this.presence.lose(this.left);
    this.hand.forget();
    this.hand.forgetPixels();
    this.cover.forget();
    this.held?.place.swing?.forget();
    this.other.forget();
  }

  /** The hand has turned while nobody saw it: the thing goes softly to where it stands in it now. */
  private isElsewhere() {
    this.hand.forgetPlace();
    this.cover.forget();
    this.takeUp();
    this.moves = this.presence.show > 0;
  }

  /** It is a left hand that was taken for a right one, or the other way round. */
  private isOther() {
    this.moves = this.presence.show > 0;
    if (!this.moves) {
      this.lose();
      this.takeUp();
    }
    this.hand.forget();
    this.cover.forget();
  }

  /** A cup and a bag, too, stand on a hand that is held out flat with its palm up. */
  private settle(pose: HandPose) {
    const { thing, place } = this.held!;
    const { hold, body } = thing;
    const bears =
      hold === "palm" ||
      (hold === "wrap" && body.kind === "square") ||
      (this.open.flat && upOf(pose) > (this.bears ? 0.4 : 0.6));
    if (bears === this.bears) return this.presence.stay();
    // a bag does not slide from the fingers onto the palm: it goes and comes again
    if (hold === "hang" && this.presence.leave()) return;
    this.bears = bears;
    if (hold === "hang") {
      this.presence.come(bears ? 0 : HOOKED);
      this.takeUp();
      place.swing?.forget();
      return;
    }
    this.moves = this.presence.show > 0;
    place.regrip(pose.palm, bears);
  }

  /** Behind the fingers lie cords in a fist, or in a hand with its back to the viewer, wherever the bones say they are. */
  private get tuck(): number {
    const { pose } = this;
    const swing = this.held?.place.swing;
    if (!pose || !swing || this.bears) return 0;
    const { position, turn } = pose.palm;
    const away = new Vector3(0, 0, 1).applyQuaternion(turn).dot(position) / position.length();
    return 14 * Math.min(Math.max(2.5 * away, swing.gathered, 0), 1);
  }

  /** The light on the hand, from a small copy of the last picture. */
  lit(small: SmallPicture, dt: number) {
    const { pose, lens } = this;
    if (!pose || !lens || !this.presence.seenFor) return;
    const read = readLight(small, limbsOf(pose.points, pose.scale), lens, pose.palm.turn);
    if (read) this.light.take(read, dt);
  }

  /** What is to be drawn at this moment, which may lie between two pictures of the camera. */
  drawn(now: number): Drawn {
    const dt = Math.min(Math.max((now - this.drawnAt) / 1000, 0), 0.1);
    this.drawnAt = now;
    this.spin.step(dt);
    const spin = new Quaternion().setFromAxisAngle(Y, this.spin.angle);
    const spun = ({ position, turn }: Stand) => ({ position, turn: turn.clone().multiply(spin) });
    // a hand that has been gone for a while is not somewhere near its last place
    const gone = (this.last - this.seenAt) / 1000 > GONE;
    const limbs = gone || this.left ? [] : [...this.limbs, ...this.other.limbs];
    return {
      limbs,
      known: gone || (this.presence.seenFor > 0 && this.seenAt === this.last),
      body: this.thing?.body,
      gathered: this.bears ? undefined : this.held?.place.swing?.gathered,
      tuck: this.tuck,
      at: spun(this.at),
      before: spun(this.before),
      shutter: 0.5,
      show: this.presence.step(dt),
      light: this.light.value,
    };
  }
}
