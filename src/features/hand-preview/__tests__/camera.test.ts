import { afterEach, describe, expect, it, vi } from "vitest";

import { openCamera } from "../engine/camera";

function cameraThat(answers: () => Promise<unknown>) {
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn(answers) } });
}
const fails = (name: string) => () => Promise.reject(Object.assign(new Error(name), { name }));

describe("the camera", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["NotAllowedError", "refused"],
    ["NotFoundError", "missing"],
    ["NotReadableError", "busy"],
    ["TypeError", "failed"],
  ])("says why it is not there: %s", async (name, trouble) => {
    cameraThat(fails(name));
    await expect(openCamera()).rejects.toMatchObject({ trouble });
  });

  it("says so where a browser has none to give", async () => {
    vi.stubGlobal("navigator", {});
    await expect(openCamera()).rejects.toMatchObject({ trouble: "unsupported" });
  });

  it("gives the camera its own exposure back before it lets go of it", async () => {
    const said: string[] = [];
    const track = {
      getCapabilities: () => ({
        exposureMode: ["manual", "continuous"],
        exposureTime: { min: 10, max: 5000 },
      }),
      applyConstraints: ({ advanced }: { advanced: { exposureMode: string }[] }) => {
        said.push(advanced[0]!.exposureMode);
        return Promise.resolve();
      },
      stop: () => said.push("stop"),
    };
    cameraThat(() => Promise.resolve({ getVideoTracks: () => [track], getTracks: () => [track] }));
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    const camera = await openCamera();
    expect(await camera.hurry()).toBe(true);
    camera.close();
    await vi.waitFor(() => expect(said).toEqual(["manual", "continuous", "stop"]));
  });
});
