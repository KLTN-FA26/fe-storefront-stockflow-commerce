/** Why the camera is not there, in the words the page has an answer for. */
export type CameraTrouble = "refused" | "missing" | "busy" | "unsupported" | "failed";

export class CameraError extends Error {
  constructor(readonly trouble: CameraTrouble) {
    super(trouble);
    this.name = "CameraError";
  }
}

const TROUBLE: Readonly<Record<string, CameraTrouble>> = {
  NotAllowedError: "refused",
  SecurityError: "refused",
  NotFoundError: "missing",
  OverconstrainedError: "missing",
  NotReadableError: "busy",
  AbortError: "busy",
};

/** What a camera lets a page set; the types of the browser do not know them yet. */
type Exposure = { exposureMode?: string; exposureTime?: number };
type ExposureRange = { exposureMode?: string[]; exposureTime?: { min: number; max: number } };

/** The longest time a picture may take, in the camera's unit of a ten-thousandth of a second: a thirtieth of a second. */
const LONGEST = 330;

export type Camera = { video: HTMLVideoElement; close(): void; hurry(): Promise<boolean> };

/** Asks for the camera. Its picture runs in a video element that the caller may put on the page. */
export async function openCamera(): Promise<Camera> {
  if (!navigator.mediaDevices?.getUserMedia) throw new CameraError("unsupported");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 },
      },
    });
  } catch (error) {
    throw new CameraError(TROUBLE[(error as Error).name] ?? "failed");
  }
  const track = stream.getVideoTracks()[0]!;
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  const set = async (wish: Exposure) => {
    try {
      await track.applyConstraints({ advanced: [wish as MediaTrackConstraintSet] });
      return true;
    } catch {
      return false;
    }
  };
  let hurried = false;
  const close = () => {
    const stop = () => {
      stream.getTracks().forEach((one) => one.stop());
      video.srcObject = null;
    };
    if (!hurried) return stop();
    // the camera itself keeps what it was told, and the next program would find it dark
    hurried = false;
    const late = new Promise((done) => setTimeout(done, 200));
    void Promise.race([set({ exposureMode: "continuous" }), late]).then(stop);
  };
  try {
    await video.play();
  } catch {
    close();
    throw new CameraError("failed");
  }
  return {
    video,
    close,
    /** In a dim room a camera opens its shutter so long that it gives ten pictures a second; this holds it to thirty. */
    async hurry() {
      const range = (track.getCapabilities?.() ?? {}) as ExposureRange;
      const { min, max } = range.exposureTime ?? {};
      if (!range.exposureMode?.includes("manual") || min === undefined || max === undefined)
        return false;
      if (max < LONGEST) return false;
      hurried = true;
      hurried = await set({ exposureMode: "manual", exposureTime: Math.max(min, LONGEST) });
      return hurried;
    },
  };
}
