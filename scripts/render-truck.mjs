/**
 * Writes `public/landing/3d/truck-<n>.webp`, one per ink (`INKS`, in their order): the page's own 3D truck as it stands
 * at the dock, rendered by the page itself, for whoever cannot be shown the model yet or at all. To be run again when the
 * model, its light, its place, the lettering or the inks change.
 *
 *   node scripts/render-truck.mjs [url of the running shop]      (needs Chrome; its path in CHROME)
 *
 * It prints where on the dock's picture the cut lies: `TRUCK_STILL` in `journey/truck-still.ts`.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = process.argv[2] ?? "http://localhost:3000/";
const port = 9222 + Math.floor(Math.random() * 500);
const chrome = spawn(
  process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${mkdtempSync(join(tmpdir(), "truck-"))}`,
    "--ignore-gpu-blocklist",
    "--enable-gpu",
    "about:blank",
  ],
  { stdio: "ignore" },
);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let page;
for (let tries = 0; tries < 50 && !page; tries += 1) {
  await sleep(200);
  page = await fetch(`http://127.0.0.1:${port}/json`)
    .then((answer) => answer.json())
    .then((all) => all.find(({ type }) => type === "page"))
    .catch(() => undefined);
}
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve) => (socket.onopen = resolve));
const waiting = new Map();
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  waiting.get(message.id)?.(message.result);
  waiting.delete(message.id);
};
let id = 0;
const send = (method, params = {}) =>
  new Promise((resolve) => {
    waiting.set((id += 1), resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
const run = async (expression) => {
  const out = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (out.exceptionDetails) throw new Error(JSON.stringify(out.exceptionDetails));
  return out.result.value;
};

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: 1920,
  height: 1080,
  deviceScaleFactor: 1,
  mobile: false,
});
// The drawing is read back after its frame.
await send("Page.addScriptToEvaluateOnNewDocument", {
  source: `{ const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, options) {
      return get.call(this, kind, kind === "webgl2" ? { ...options, preserveDrawingBuffer: true } : options);
    }; }`,
});
await send("Page.navigate", { url });
await sleep(6000);
// The model takes its picture's place only while nobody looks: it is waited for a stage ahead of the dock.
await run(`document.querySelector('[data-go="print"]').click()`);
const slot = "document.querySelector('[data-truck-slot]')";
const stands = () => run(`${slot}.dataset.ready === ""`);
for (let tries = 0; tries < 80 && !(await stands()); tries += 1) await sleep(500);
if (!(await stands())) throw new Error("The model has not come");
await run(`document.querySelector('[data-go="dock"]').click()`);
await sleep(3000);

const discs = `document.querySelectorAll('[data-scene="hero"] input[type="radio"]')`;
const inks = await run(`${discs}.length`);
for (let ink = 0; ink < inks; ink += 1) {
  await run(`${discs}[${ink}].click()`);
  await sleep(1500);
  const { box, file } = await run(`(async () => {
    const canvas = ${slot}.querySelector("canvas");
    const { width, height } = canvas;
    const gl = canvas.getContext("webgl2");
    const light = new Uint8Array(width * height * 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, light);
    const plate = new Image();
    plate.src = "/landing/plates/p5-dock-dusk.webp";
    await plate.decode();
    const under = new OffscreenCanvas(width, height).getContext("2d");
    under.drawImage(plate, 0, 0, width, height);
    const yard = under.getImageData(0, 0, width, height).data;
    const out = new ImageData(width, height);
    let [left, top, right, bottom] = [width, height, 0, 0];
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
      const from = ((height - 1 - y) * width + x) * 4, to = (y * width + x) * 4;
      const alpha = light[from + 3];
      // Light that is only added has more colour than cover, which no picture can hold: there it covers more, with the
      // yard's own colour mixed in.
      const cover = Math.max(alpha, light[from], light[from + 1], light[from + 2]);
      if (cover < 3) continue;
      for (let c = 0; c < 3; c += 1)
        out.data[to + c] = Math.min(255, ((light[from + c] + ((cover - alpha) / 255) * yard[to + c]) * 255) / cover);
      out.data[to + 3] = cover;
      left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
    }
    const whole = new OffscreenCanvas(width, height);
    whole.getContext("2d").putImageData(out, 0, 0);
    const cut = new OffscreenCanvas(right - left, bottom - top);
    cut.getContext("2d").drawImage(whole, -left, -top);
    const bytes = new Uint8Array(await (await cut.convertToBlob({ type: "image/webp", quality: 0.9 })).arrayBuffer());
    let text = "";
    for (const byte of bytes) text += String.fromCharCode(byte);
    return { box: { width: cut.width, height: cut.height, left: left / width, top: top / height, share: cut.width / width }, file: btoa(text) };
  })()`);
  writeFileSync(`public/landing/3d/truck-${ink}.webp`, Buffer.from(file, "base64"));
  console.log(ink, box);
}
chrome.kill();
process.exit(0);
