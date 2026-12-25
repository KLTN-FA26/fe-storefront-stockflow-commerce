/**
 * Draws the stills of the products (`public/print/product-*.webp`, `shelf-*.webp`) with the shader that draws them
 * on the page, so nothing moves when a canvas takes a still's place. Run it in the console of a production build, on
 * /san-pham and then on /tra-hang-khieu-nai, in a window of 4320 by 1600: each call shows one picture as four grey
 * sheets side by side (red, green, blue, cover) over a ramp of 256 greys. Save each window as a picture and give them
 * all to `product-stills.py`. The first call answers with the names, in the order the calls show them. The clear cup is
 * drawn from the photograph that `clear-plastic.py` made see-through; afterwards run `trial-previews.py`, which cuts the
 * trial data's pictures out of these stills.
 */
(async () => {
  const WIDTH = 1080;
  const HEIGHT = 1560;
  const wait = (ms) => new Promise((then) => setTimeout(then, ms));
  const until = async (is) => {
    for (let i = 0; i < 200 && !is(); i++) await wait(100);
    return is();
  };
  const all = () => [...document.querySelectorAll("[data-product] canvas")];
  const onShelf = (names) => names.filter((name) => name?.startsWith("shelf-"));
  const nameOf = (canvas) =>
    /print(?:%2F|\/)((?:shelf|product)-[a-z-]+)\.webp/.exec(
      canvas.parentElement.querySelector("img").src,
    )?.[1];

  const state = (window.__stills ??= { made: new Map(), at: 0 });
  if (!state.names) {
    const wide = document.createElement("style");
    wide.textContent = `[data-product] canvas { width: ${WIDTH}px !important }`;
    document.head.append(wide);
    // The first a canvas shows is the product at rest: with the sample's print, or bare for a visitor with their own.
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (...given) {
      draw.apply(this, given);
      const { canvas } = this;
      const name = canvas.isConnected && canvas.closest("[data-product]") && nameOf(canvas);
      if (!name || canvas.width !== WIDTH || state.made.has(name)) return;
      const kept = new OffscreenCanvas(WIDTH, HEIGHT);
      kept.getContext("2d").drawImage(canvas, 0, 0);
      state.made.set(name, kept);
    };
    const pages = all().filter((canvas) => nameOf(canvas).startsWith("product-"));
    for (const canvas of pages) {
      const region = canvas.closest("[data-turns]") ?? canvas.closest("[data-product]");
      const box = region.getBoundingClientRect();
      region.dispatchEvent(
        new PointerEvent("pointermove", {
          clientX: box.left + box.width / 2,
          movementX: 1,
        }),
      );
    }
    await until(() => pages.every((canvas) => state.made.has(nameOf(canvas))));
    const field = document.querySelector("main input:not([type=radio])");
    if (field) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "A");
      field.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(200);
      state.made.forEach((_, name) => name.startsWith("shelf-") && state.made.delete(name));
      document.querySelector('header a[href="/phuong-phap-in"]').click();
      await until(() => location.pathname === "/phuong-phap-in" && !all().length);
      state.made.forEach((_, name) => name.startsWith("shelf-") && state.made.delete(name));
      history.back();
      await until(() => {
        const shown = onShelf(all().map(nameOf));
        return shown.length > 0 && onShelf([...state.made.keys()]).length === shown.length;
      });
    }
    state.names = [...state.made.keys()];
  }

  const name = state.names[state.at++ % state.names.length];
  const { data } = state.made.get(name).getContext("2d").getImageData(0, 0, WIDTH, HEIGHT);
  let sheet = document.getElementById("still");
  if (!sheet) {
    sheet = document.createElement("canvas");
    sheet.id = "still";
    sheet.width = 4 * WIDTH;
    sheet.height = HEIGHT + 40;
    sheet.style.cssText = "position:fixed;left:0;top:0;z-index:2147483647;background:#000";
    document.documentElement.append(sheet);
  }
  const ink = sheet.getContext("2d");
  for (let part = 0; part < 4; part++) {
    const grey = new ImageData(WIDTH, HEIGHT);
    for (let i = 0; i < data.length; i += 4) {
      grey.data.fill(data[i + part], i, i + 3);
      grey.data[i + 3] = 255;
    }
    ink.putImageData(grey, part * WIDTH, 0);
  }
  for (let level = 0; level < 256; level++) {
    ink.fillStyle = `rgb(${level} ${level} ${level})`;
    ink.fillRect(level * 16, HEIGHT, 16, 40);
  }
  await new Promise((then) => requestAnimationFrame(() => requestAnimationFrame(then)));
  return state.names.join(" ");
})();
