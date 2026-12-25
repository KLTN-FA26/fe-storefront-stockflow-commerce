/** The most pixels a frame of the film is wide: as sharp as the window up to here. */
const WIDEST = 2560;

/**
 * Gives one of the film's canvases as many pixels as it has in the window; false while it is not laid out. Asked before
 * the canvas has its context too: once that is there the page waits for the graphics card at each of the two numbers,
 * and the first frame drawn is the first one under the hand.
 */
export function sizeCanvas(canvas: HTMLCanvasElement): boolean {
  const { clientWidth, clientHeight } = canvas;
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5, WIDEST / Math.max(1, clientWidth));
  const width = Math.round(clientWidth * ratio);
  const height = Math.round(clientHeight * ratio);
  if (!width || !height) return false;
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  return true;
}
