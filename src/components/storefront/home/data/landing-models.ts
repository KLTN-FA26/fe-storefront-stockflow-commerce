import { existsSync } from "node:fs";
import path from "node:path";

import { TRUCK_MODEL_SRC } from "./landing-assets";

/**
 * The 3D models that take the place of the ones the stage builds in code. Dropping the file in `public/` is all it
 * takes: the page looks for it when it is rendered on the server, so the browser never asks for a file that is not
 * there. Server only.
 */
export function suppliedTruckModel(): string | null {
  return existsSync(path.join(process.cwd(), "public", TRUCK_MODEL_SRC)) ? TRUCK_MODEL_SRC : null;
}
