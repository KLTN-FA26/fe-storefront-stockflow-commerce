import { Quaternion, Vector3, type Object3D } from "three";

/** How far the lid goes up: a little past upright, where one leans back by itself. The files are clear up to 115°. */
export const LID_OPEN_RAD = (105 * Math.PI) / 180;
/** How long it takes from shut to open. */
export const LID_MS = 700;

const X_AXIS = new Vector3(1, 0, 0);

type Move = { from: number; to: number; startedAt: number | null };

const smooth = (share: number) => share * share * (3 - 2 * share);

/** The lid of the box on show: a part of the model that turns about its own X axis, which lies along the hinge. */
export class LidHinge {
  private part: Object3D | null = null;
  /** How the file has it, shut. */
  private readonly shut = new Quaternion();
  private angle = 0;
  private move: Move | null = null;

  /** Takes the lid of another model, which is shut; `null` for one that has none. */
  take(lid: Object3D | null): void {
    this.part = lid;
    if (lid) this.shut.copy(lid.quaternion);
    this.angle = 0;
    this.move = null;
  }

  get lid(): Object3D | null {
    return this.part;
  }

  /** Whether the lid is up, or on its way there. */
  get open(): boolean {
    return (this.move?.to ?? this.angle) > 0;
  }

  turn(open: boolean, animated: boolean): void {
    const to = open ? LID_OPEN_RAD : 0;
    this.move = { from: this.angle, to, startedAt: null };
    if (!animated) this.settle();
  }

  /** Makes the next step of a turn under way; false when there is none. */
  step(time: number): boolean {
    const { move } = this;
    if (!move) return false;
    move.startedAt ??= time;
    const share = Math.min((time - move.startedAt) / LID_MS, 1);
    if (share >= 1) this.move = null;
    this.place(move.from + (move.to - move.from) * smooth(share));
    return true;
  }

  /** Ends a turn under way where it was going. */
  settle(): void {
    const { move } = this;
    this.move = null;
    if (move) this.place(move.to);
  }

  /** What `read` finds while the lid stands open; it is put back afterwards. */
  whileOpen<T>(read: () => T): T {
    const { angle } = this;
    this.place(LID_OPEN_RAD);
    try {
      return read();
    } finally {
      this.place(angle);
    }
  }

  private place(angle: number): void {
    this.angle = angle;
    // Turned the negative way, the front edge goes up and back.
    this.part?.quaternion.setFromAxisAngle(X_AXIS, -angle).premultiply(this.shut);
    this.part?.updateMatrixWorld(true);
  }
}
