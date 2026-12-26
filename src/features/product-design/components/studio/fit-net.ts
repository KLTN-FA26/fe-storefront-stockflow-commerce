import type { ProductKind } from "../../engine";
import { netOf, type Net } from "../../engine/surfaces/net";

/** Air between two faces in CSS px: over each stands a line with its name. */
export const NAME_PX = 28;
/** Air left round the whole. */
const EDGE_PX = 16;

/**
 * The faces laid flat as large as `box` takes them, in CSS px: how many px a mm is, and where each face's middle lies.
 * `null` while the box has no room (not laid out yet).
 */
export function fitNet(
  kind: ProductKind,
  faces: readonly { code: string; width: number; height: number }[],
  box: { width: number; height: number },
): { scale: number; places: Net["places"] } | null {
  const bare = netOf(kind, faces);
  const aired = netOf(kind, faces, 1);
  const between = { x: aired.width - bare.width, y: aired.height - bare.height };
  const wide = box.width - 2 * EDGE_PX - between.x * NAME_PX;
  const tall = box.height - 2 * EDGE_PX - (between.y + 1) * NAME_PX;
  const scale = Math.min(wide / bare.width, tall / bare.height);
  if (!(scale > 0)) return null;
  const net = netOf(kind, faces, NAME_PX / scale);
  const left = (box.width - net.width * scale) / 2;
  const top = (box.height - net.height * scale + NAME_PX) / 2;
  return {
    scale,
    places: net.places.map((place) => ({
      ...place,
      x: left + place.x * scale,
      y: top + place.y * scale,
    })),
  };
}
