import { OrthographicCamera, Vector3, type Box3 } from "three";

import { PICTURE_TILT_RAD, type PictureExtent } from "../surfaces/cup-behind";

/** Room round the product in its picture (mm), so an antialiased edge is not cut. */
const PICTURE_MARGIN_MM = 1;

/** A picture of the bare product from the front, and what it shows in mm. */
export type ProductPicture = { blob: Blob; extent: PictureExtent };

/**
 * The camera of the product's picture: at the front (+Z), `PICTURE_TILT_RAD` above the horizon, without perspective, so
 * a mm is the same length all over the picture. `extent` holds the whole of `box`, measured from the middle of its base.
 */
export function pictureCamera(box: Box3): { camera: OrthographicCamera; extent: PictureExtent } {
  const size = box.getSize(new Vector3());
  const base = box.getCenter(new Vector3()).setY(box.min.y);
  const [cos, sin] = [Math.cos(PICTURE_TILT_RAD), Math.sin(PICTURE_TILT_RAD)];
  const depth = size.z / 2;
  const extent: PictureExtent = {
    halfWidthMm: size.x / 2 + PICTURE_MARGIN_MM,
    topMm: size.y * cos + depth * sin + PICTURE_MARGIN_MM,
    bottomMm: -depth * sin - PICTURE_MARGIN_MM,
  };
  const reach = size.length();
  const { halfWidthMm, topMm, bottomMm } = extent;
  const camera = new OrthographicCamera(
    -halfWidthMm,
    halfWidthMm,
    topMm,
    bottomMm,
    reach / 100,
    reach * 4,
  );
  camera.position.set(0, sin, cos).multiplyScalar(reach * 2);
  camera.position.add(base);
  camera.lookAt(base);
  camera.updateMatrixWorld();
  return { camera, extent };
}
