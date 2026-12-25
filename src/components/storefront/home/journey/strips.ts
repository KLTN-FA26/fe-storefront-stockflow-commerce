/** Lines of a picture handed over at a time. */
const STRIP = 210;

/**
 * Hands a large picture to the graphics memory a strip at a time, waiting for `next` before each: whole, it is more than
 * a frame's work. False when it was given up on the way.
 */
export async function layStrips(
  gl: WebGL2RenderingContext,
  picture: ImageBitmap | HTMLCanvasElement,
  {
    hold,
    next,
    gone,
  }: {
    /** Takes the picture's texture in hand: others may have been in between. */
    hold: () => void;
    next: () => Promise<void>;
    gone: () => boolean;
  },
): Promise<boolean> {
  const { width, height } = picture;
  // A canvas stays where it was drawn, in the graphics memory; asked for plainer pixels it would have to leave it.
  const plain: ImageBitmapOptions | undefined =
    picture instanceof HTMLCanvasElement
      ? undefined
      : { premultiplyAlpha: "none", colorSpaceConversion: "none" };
  await next();
  if (gone()) return false;
  hold();
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (let y = 0; y < height; y += STRIP) {
    const strip = await createImageBitmap(picture, 0, y, width, Math.min(STRIP, height - y), plain);
    await next();
    if (gone()) {
      strip.close();
      return false;
    }
    hold();
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, strip);
    strip.close();
  }
  await next();
  if (gone()) return false;
  hold();
  gl.generateMipmap(gl.TEXTURE_2D);
  return true;
}
