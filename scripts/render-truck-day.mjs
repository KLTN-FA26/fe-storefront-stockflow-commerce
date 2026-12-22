/**
 * Writes the landing's 3D truck in daylight, for the public pages that show it on a coloured ground: the same model,
 * dressing and lettering (`journey/truck-scene.ts`), under a studio's light instead of the dock's lamps.
 *
 *   public/print/truck-side.webp      from the side, a long lens (the delivery page)
 *   public/print/truck-rim-*.webp     its rims, turned over it as it rolls (`RIMS` in `content/delivery-page.tsx`)
 *   public/print/truck-corner.webp    three quarters from the front (the process page)
 *   public/print/truck-dock.webp      and as the landing shows it, by its dock at dusk (the about page)
 *
 *   node scripts/render-truck-day.mjs [folder]      (Node 22.13+, Chrome; its path in CHROME)
 *
 * To be run again when the model or the lettering changes.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const folder = process.argv[2] ?? "public/print";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const PAGE = `<!doctype html>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@800">
<style>body{margin:0} #slot{width:2880px}</style>
<div id="slot"></div>
<script type="importmap">{"imports":{
  "three":"/node_modules/three/build/three.module.js",
  "three/examples/jsm/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from "three";
import { mountTruckScene } from "/src/components/storefront/home/journey/truck-scene.ts";

// The scene keeps itself to itself; what draws it is handed over at its first frame.
await document.fonts.load("800 190px Inter", "StockFlow");
let held;
THREE.Scene.prototype.onBeforeRender = function (renderer, scene) { held ??= { renderer, scene }; };
const dock = await mountTruckScene({
  slot: document.querySelector("#slot"), model: "/landing/3d/truck.glb",
  plate: "/landing/plates/p5-dock-dusk.webp", logo: LOGO,
  wordmark: WORDMARK, ink: "#7a1226", fontFamily: "Inter, Arial, sans-serif", still: () => true,
});
const { renderer, scene } = held;
let truck, home;
// First the dock itself: the photograph of the yard, and the truck on it a little further back than on the landing, so
// that a low, wide window still holds all of it.
window.shootDock = async ({ back }) => {
  const plate = new Image();
  plate.src = "/landing/plates/p5-dock-dusk.webp";
  await plate.decode();
  const out = new OffscreenCanvas(plate.naturalWidth, plate.naturalHeight);
  const ctx = out.getContext("2d");
  ctx.drawImage(plate, 0, 0);
  dock.set({ eye: { x: 0, y: 1.45, z: 0, pitch: 0 }, away: 0, lights: 1, back });
  ctx.drawImage(renderer.domElement, 0, 0, out.width, out.height);
  window.picture = out;
};
window.toDay = () => {
truck = scene.children.find((each) => each.isGroup && each.getObjectByProperty("isSprite", true) && each.scale.y > 0 && !each.children.some((one) => one.scale.y < 0));
// By day: no lamps, no wet floor, none of the dock's light.
for (const child of [...scene.children]) if (child !== truck) scene.remove(child);
const gone = [];
truck.traverse((each) => { if (each.isLight || each.isSprite || each.material?.isMeshBasicMaterial) gone.push(each); });
for (const each of gone) each.removeFromParent();
// The darkness that fills the chassis at the dock is seen from the side here: less of it, and not quite black.
truck.traverse((each) => {
  if (each.material?.color?.getHex() !== 0x0b0b0c) return;
  const { height } = each.geometry.parameters;
  each.position.y += height === 0.45 ? 0.2 : height * 0.19;
  each.scale.y = 0.62;
  each.material.color.set(0x16171a);
});

const studio = new THREE.Scene();
const card = (w, h, x, y, z, light) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(light, light, light * 0.97), side: THREE.DoubleSide }));
  mesh.position.set(x, y, z); mesh.lookAt(0, 1, 0); studio.add(mesh);
};
studio.background = new THREE.Color(0.75, 0.76, 0.78);
card(16, 7, -3, 11, 7, 4.5);
card(7, 7, -13, 5, 5, 2.4);
card(40, 40, 0, -6, 0, 0.32);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(studio, 0.03).texture;
scene.environmentIntensity = 0.62;
const sun = new THREE.DirectionalLight(0xfff4e4, 1.5);
sun.position.set(-5, 9, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.radius = 5;
sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 });
scene.add(sun, sun.target);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.setPixelRatio(1);
home = truck.rotation.y - THREE.MathUtils.degToRad(23);
};

window.shoot = ({ yaw, fov, eye, at, width, height }) => {
  truck.position.set(0, 0, 0);
  truck.rotation.y = home + THREE.MathUtils.degToRad(yaw);
  const camera = new THREE.PerspectiveCamera(fov, width / height, 1, 400);
  camera.position.set(...eye); camera.lookAt(...at); camera.updateMatrixWorld();
  renderer.setSize(width, height, false);
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);
  const out = new OffscreenCanvas(width, height);
  out.getContext("2d").drawImage(renderer.domElement, 0, 0);
  window.picture = out;
};
/** The picture inside \`box\`, \`wide\` pixels wide; with \`disc\`, only that circle of it. */
window.file = async (box, wide, disc) => {
  const k = box.width / wide;
  const { left, top, width, height } = disc
    ? { left: box.left + (disc.x - disc.r) * k, top: box.top + (disc.y - disc.r) * k, width: disc.r * 2 * k, height: disc.r * 2 * k }
    : box;
  if (disc) wide = disc.r * 2;
  const scale = wide / width;
  const cut = new OffscreenCanvas(wide, Math.round(height * scale));
  const ctx = cut.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  if (disc) { ctx.arc(disc.r, disc.r, disc.r, 0, 7); ctx.clip(); }
  ctx.drawImage(window.picture, left, top, width, height, 0, 0, cut.width, cut.height);
  const bytes = new Uint8Array(await (await cut.convertToBlob({ type: "image/webp", quality: 0.92 })).arrayBuffer());
  let text = ""; for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
};
window.bounds = () => {
  const { width, height } = window.picture;
  const { data } = window.picture.getContext("2d").getImageData(0, 0, width, height);
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1)
    if (data[(y * width + x) * 4 + 3] > 8) { left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
  return { left, top, width: right - left, height: bottom - top };
};
window.ready = true;
</script>`;

const brand = readFileSync("src/constants/brand.ts", "utf8");
const read = (key) => JSON.stringify(new RegExp(`${key}:\\s*"([^"]+)"`).exec(brand)[1]);
const page = PAGE.replace("LOGO", read("logoSrc")).replace(
  "WORDMARK",
  `{ primary: ${read("primary")}, accent: ${read("accent")} }`,
);
const server = createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://x").pathname);
  if (path === "/") return response.setHeader("content-type", "text/html").end(page);
  try {
    const file = readFileSync(/^\/(src|node_modules)\//.test(path) ? `.${path}` : `public${path}`);
    if (/\.[jt]s$/.test(path)) response.setHeader("content-type", "text/javascript");
    // A picture may be drawn finer than a frame of the film; the shine on its floor is blurred for the film's own size.
    const source = () =>
      file
        .toString()
        .replace("MAX_WIDTH = 1920", "MAX_WIDTH = 2880")
        .replace("divideScalar(3)", "divideScalar(4.5)");
    response.end(path.endsWith(".ts") ? stripTypeScriptTypes(source()) : file);
  } catch {
    response.writeHead(404).end();
  }
}).listen(0, "127.0.0.1");
await new Promise((resolve) => server.once("listening", resolve));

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
try {
  let target;
  for (let tries = 0; tries < 50 && !target; tries += 1) {
    await sleep(200);
    target = await fetch(`http://127.0.0.1:${port}/json`)
      .then((answer) => answer.json())
      .then((all) => all.find(({ type }) => type === "page"))
      .catch(() => undefined);
  }
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => (socket.onopen = resolve));
  const waiting = new Map();
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Runtime.exceptionThrown")
      console.error(message.params.exceptionDetails.exception?.description);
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
  await send("Runtime.enable");
  await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/` });
  for (let tries = 0; !(await run("window.ready === true")); tries += 1) {
    if (tries > 120) throw new Error("The truck did not come up");
    await sleep(500);
  }
  const cut = async (name, ...how) => {
    const text = await run(`file(${how.map((each) => JSON.stringify(each)).join(",")})`);
    writeFileSync(join(folder, name), Buffer.from(text, "base64"));
  };
  const picture = async (name, wide, view, discs = {}) => {
    await run(`shoot(${JSON.stringify(view)})`);
    const box = await run("bounds()");
    await cut(name, box, wide);
    for (const [disc, where] of Object.entries(discs)) await cut(disc, box, wide, where);
    console.log(name, wide, Math.round((box.height * wide) / box.width));
  };
  await run(`shootDock({ back: 1.18 })`);
  await cut("truck-dock.webp", { left: 0, top: 0, width: 2880, height: 1620 }, 2400);
  await run("toDay()");
  await picture(
    "truck-side.webp",
    2400,
    { yaw: 0, fov: 9, eye: [0, 1.5, 50], at: [0, 1.5, 0], width: 3600, height: 1700 },
    {
      "truck-rim-front.webp": { x: 389, y: 914.5, r: 96 },
      "truck-rim-rear.webp": { x: 1731.5, y: 912.5, r: 96 },
    },
  );
  await picture("truck-corner.webp", 1400, {
    yaw: 32,
    fov: 16,
    eye: [0, 2.1, 27],
    at: [0, 1.45, 0],
    width: 3000,
    height: 1700,
  });
} finally {
  chrome.kill();
  server.close();
}
process.exit(0);
