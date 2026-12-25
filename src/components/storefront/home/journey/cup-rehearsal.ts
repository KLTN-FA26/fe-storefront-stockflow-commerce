import { DEFAULT_NAME } from "../cup-demo-artwork";
import { drawCupComposite } from "./cup-composite";
import { CUP_SIZE, cupPhoto } from "./cup-photo";

/**
 * Prints a cup nobody sees once the page rests (`rests` is false when it is gone). For the first one the browser builds
 * programs, for a tenth of a second and more, and a visitor's first press on an ink should not have to wait for that.
 */
export async function rehearseCup(ink: string, rests: () => Promise<boolean>): Promise<void> {
  try {
    const photo = await cupPhoto();
    if (!(await rests())) return;
    const canvas = Object.assign(document.createElement("canvas"), CUP_SIZE);
    // Twice: an empty canvas and one that has been drawn on take different programs.
    for (let count = 0; count < 2; count += 1) {
      drawCupComposite(canvas, { photo, ink, text: DEFAULT_NAME });
      // Only a canvas somebody looks at is really drawn; made into a picture it is too, and the page does not wait.
      (await createImageBitmap(canvas)).close();
    }
  } catch {
    // Then the first press takes that long.
  }
}
