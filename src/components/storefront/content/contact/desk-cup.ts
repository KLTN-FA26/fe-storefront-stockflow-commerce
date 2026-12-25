import { drawArtwork, loadArtwork } from "@/components/storefront/home/cup-demo-artwork";
import { bendBand, type CupWall } from "@/components/storefront/home/journey/cup-composite";

/** The photograph of the desk, in its own pixels, and the part of it in which the cup stands. */
export const PHOTO = { width: 2240, height: 1260 } as const;
export const CUP = { left: 440, top: 736, width: 340, height: 376 } as const;

/**
 * The cup's wall in that part, measured on the photograph: from 6 mm under the lip to the foot, which the print itself
 * keeps clear of. The lens looked down on it, a little more on the foot than on the lip. A pixel wider than the paper,
 * or a white line would stand along the print.
 */
const share = {
  across: (x: number) => (x - CUP.left) / CUP.width,
  down: (y: number) => (y - CUP.top) / CUP.height,
};
const WALL: CupWall = {
  centre: share.across(609.9),
  footCentre: share.across(606.2),
  top: share.down(749),
  bottom: share.down(1077),
  halfTop: 159.6 / CUP.width,
  halfBottom: 113.4 / CUP.width,
  rise: 22 / CUP.height,
  bow: 27.5 / CUP.height,
};
/** Its middle circumference by its slant: a squatter cup than the one on the home page. */
const ASPECT = 2.4;
/** The print unrolled, twice as fine as the photograph. */
const BAND = { width: 1696, height: Math.round(1696 / ASPECT) } as const;

/** The print of `ink` with the name, unrolled, on white paper. */
export async function unrolled(ink: string, name: string): Promise<HTMLCanvasElement> {
  await loadArtwork();
  const band = document.createElement("canvas");
  band.width = BAND.width;
  band.height = BAND.height;
  drawArtwork(band, ink, name);
  const ctx = band.getContext("2d");
  if (ctx) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, band.width, band.height);
  }
  return band;
}

/**
 * The band bent round the cup and the photograph multiplied into it, so the print stands in the light of its own
 * picture: the lamp's or none. Only the wall is drawn; the picture under it shows the rest. As fine as the photograph
 * and no finer, or it would look cut out.
 */
export function drawDeskCup(
  canvas: HTMLCanvasElement,
  photo: CanvasImageSource,
  band: HTMLCanvasElement,
) {
  const { width: w, height: h } = CUP;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { centre, footCentre = centre, top, bottom, halfTop, halfBottom, rise = 0, bow } = WALL;
  ctx.beginPath();
  // Its upper edge hangs below its ends as the foot does, so it is the near half of the ellipse, right to left.
  ctx.ellipse(footCentre * w, bottom * h, halfBottom * w, bow * h, 0, 0, Math.PI);
  ctx.ellipse(centre * w, top * h, halfTop * w, rise * h, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  bendBand(ctx, band, WALL, w, h);
  ctx.globalCompositeOperation = "multiply";
  ctx.drawImage(photo, -CUP.left, -CUP.top, PHOTO.width, PHOTO.height);
}
