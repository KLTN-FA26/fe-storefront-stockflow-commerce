import {
  AmbientLight,
  DirectionalLight,
  PMREMGenerator,
  type PerspectiveCamera,
  type Scene,
  type Vector3,
  type WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const ENVIRONMENT_BLUR_SIGMA = 0.04;
/**
 * How much of the room's light reaches the product. At full strength a face comes out about half as bright again as its
 * colour, and every ink looks paler on the product than on the drawing beside it.
 */
const ENVIRONMENT_INTENSITY = 0.75;

export type Lighting = { dispose(): void };

/**
 * The camera's azimuth about the target around +Y (0 at the front, +Z; PI/2 at +X). The
 * environment takes it as its yaw, so the light keeps the same side of the product as seen
 * by the viewer while the camera orbits.
 */
export function environmentYaw(camera: Vector3, target: Vector3): number {
  return Math.atan2(camera.x - target.x, camera.z - target.z);
}

/**
 * Lights the scene: a `RoomEnvironment` through `PMREMGenerator` (image-based lighting), or plain
 * ambient + key lights when `environment` is false. The key light is a child of the camera (which
 * joins the scene), so it turns with the viewer; the environment is turned by the caller with
 * `environmentYaw`. `dispose` takes the lighting out again, so it can be built anew (a restored
 * WebGL context loses the generated environment).
 */
export function lightScene(
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  environment: boolean,
): Lighting {
  if (!environment) {
    const key = new DirectionalLight("white", 2);
    // In the camera's frame: up, right and behind the viewer, aimed at the camera's own origin.
    key.position.set(1, 2, 3);
    const fill = new AmbientLight("white", 1.2);
    camera.add(key, key.target);
    scene.add(fill, camera);
    return {
      dispose: () => {
        camera.remove(key, key.target);
        scene.remove(fill, camera);
      },
    };
  }
  const generator = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const target = generator.fromScene(room, ENVIRONMENT_BLUR_SIGMA);
  scene.environment = target.texture;
  scene.environmentIntensity = ENVIRONMENT_INTENSITY;
  room.dispose();
  generator.dispose();
  return {
    dispose: () => {
      scene.environment = null;
      target.dispose();
    },
  };
}
