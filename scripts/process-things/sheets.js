import { ease } from "./numbers.js";

/**
 * What stands on the ground leaves this along its foot: darkest where it touches, gone a little way off. Under a `round`
 * foot it is an ellipse.
 */
export function foot(round) {
  const [width, height] = [1000, 90];
  const picture = new OffscreenCanvas(width, height);
  const ctx = picture.getContext("2d");
  const all = ctx.createImageData(width, height);
  for (let i = 0; i < width * height; i += 1) {
    const [across, down] = [(i % width) / width, (Math.floor(i / width) - 34) / height];
    const wide = round ? Math.sqrt(1 - (2 * across - 1) ** 2) : 1;
    const ends = round ? wide ** 1.5 : ease(0, 0.07, across) * ease(0, 0.07, 1 - across);
    const falls = (over, dark) => Math.exp(-((down / (over * wide + 0.001)) ** 2)) * dark;
    const dark = falls(0.055, 0.5) + falls(down < 0 ? 0.13 : 0.26, 0.34);
    all.data[i * 4 + 3] = Math.min(1, dark) * ends * 255;
  }
  ctx.putImageData(all, 0, 0);
  return picture;
}

/** The shade round a sheet that lies there, lit from the upper left; the sheet is a tenth in from every side. */
export function lying() {
  const picture = new OffscreenCanvas(640, 880);
  const ctx = picture.getContext("2d");
  for (const [x, y, blur, dark] of [
    [3, 4, 3, 0.42],
    [8, 14, 14, 0.3],
    [12, 26, 26, 0.14],
  ]) {
    ctx.filter = `blur(${blur}px)`;
    ctx.fillStyle = `rgb(0 0 0 / ${dark})`;
    ctx.fillRect(64 + x, 80 + y, 512, 720);
  }
  return picture;
}
