/**
 * Writes what stands on the line of the process page (src/components/storefront/content/process/goods.tsx), and the
 * delivery page's truck (content/delivery/truck.tsx):
 *
 *   public/print/process-carton.webp   a closed carton with a blank label
 *   public/print/process-truck.webp    the landing's truck, driving off to the right
 *   public/print/process-foot.webp     the shade at the foot of a sheet that stands, -round: of a cup
 *   public/print/process-sheet.webp    and round one that lies
 *   public/print/truck-side.webp       the truck from the side, driving to the left
 *   public/print/truck-rim-*.webp      its rims, front and rear, turned over it as it rolls; the script says their places
 *
 *   node scripts/render-process-things.mjs [folder] [carton,truck,foot,foot-round,sheet,truck-side,truck-rim-front,truck-rim-rear]
 *
 * Node 22.13+ and Chrome (its path in CHROME, or in CHROME_PORT the debugging port of one that is open). To be run again
 * when the truck's model, its paint or the brand changes; the places lettered over in goods.tsx are shares of these.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const folder = process.argv[2] ?? "public/print";
const names = (
  process.argv[3] ?? "carton,truck,foot,foot-round,sheet,truck-side,truck-rim-front,truck-rim-rear"
).split(",");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const brand = readFileSync("src/constants/brand.ts", "utf8");
const read = (key) => new RegExp(`${key}:\\s*"([^"]+)"`).exec(brand)[1];
const shop = {
  logo: read("logoSrc"),
  wordmark: { primary: read("primary"), accent: read("accent") },
};
const PAGE = `<!doctype html>
<style>@font-face{font-family:"Plex";src:url("/src/app/fonts/plex-sans-latin.woff2");font-weight:100 700}</style>
<script type="importmap">{"imports":{
  "three":"/node_modules/three/build/three.module.js",
  "three/examples/jsm/":"/node_modules/three/examples/jsm/"}}</script>
<script>window.brand = ${JSON.stringify(shop)}</script>
<script type="module" src="/scripts/process-things/index.js"></script>`;

/** The film sees the truck's left side and letters only that one. Here it drives the other way. */
const TURNED = [
  [
    "texture2D(livery, (vAt.xy - SIDE_FROM) / SIDE)",
    "texture2D(livery, vec2(1.0, 0.0) + vec2(-1.0, 1.0) * (vAt.xy - SIDE_FROM) / SIDE)",
  ],
  ["step(1.1, vAt.z)", "step(1.1, -vAt.z)"],
];
const turned = (source) =>
  TURNED.reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`The truck's paint no longer says ${from}`);
    return text.replace(from, to);
  }, source);

const TYPES = { js: "text/javascript", ts: "text/javascript", glb: "model/gltf-binary" };
/** What the page asks for, out of the working copy. */
function served(path, turn) {
  if (path === "/") return { type: "text/html", body: Buffer.from(PAGE) };
  const inCode = /^\/(src|node_modules|scripts)\//.test(path);
  const file = inCode ? `.${path}${/\.\w+$/.test(path) ? "" : ".ts"}` : `public${path}`;
  const type = TYPES[file.split(".").at(-1)] ?? "application/octet-stream";
  if (!file.endsWith(".ts")) return { type, body: readFileSync(file) };
  const source = readFileSync(file, "utf8");
  const code = stripTypeScriptTypes(turn ? turned(source) : source);
  return { type, body: Buffer.from(code) };
}

const open = process.env.CHROME_PORT;
const port = open ?? 9222 + Math.floor(Math.random() * 500);
const chrome = open
  ? undefined
  : spawn(
      process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe",
      [
        "--headless=new",
        `--remote-debugging-port=${port}`,
        `--user-data-dir=${mkdtempSync(join(tmpdir(), "things-"))}`,
        "--ignore-gpu-blocklist",
        "--enable-gpu",
      ],
      { stdio: "ignore" },
    );

async function browser() {
  for (let tries = 0; tries < 50; tries += 1) {
    const found = await fetch(`http://127.0.0.1:${port}/json/version`).catch(() => undefined);
    if (found) return (await found.json()).webSocketDebuggerUrl;
    await sleep(200);
  }
  throw new Error("Chrome did not open");
}

const socket = new WebSocket(await browser());
await new Promise((resolve) => (socket.onopen = resolve));
const waiting = new Map();
let [id, sessionId] = [0, undefined];
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    waiting.set((id += 1), ({ error, result }) =>
      error ? reject(new Error(`${method}: ${error.message}`)) : resolve(result),
    );
    socket.send(JSON.stringify({ id, method, params, sessionId }));
  });
function answer({ requestId, request }) {
  const { pathname, search } = new URL(request.url);
  const path = decodeURIComponent(pathname);
  let [responseCode, type, body] = [404, "text/plain", Buffer.alloc(0)];
  try {
    ({ type, body } = served(path, search === "?turned"));
    responseCode = 200;
  } catch (reason) {
    console.error(path, reason.message);
  }
  const responseHeaders = [{ name: "content-type", value: type }];
  return send("Fetch.fulfillRequest", {
    requestId,
    responseCode,
    responseHeaders,
    body: body.toString("base64"),
  });
}
socket.onmessage = ({ data }) => {
  const message = JSON.parse(data);
  if (message.method === "Fetch.requestPaused") void answer(message.params);
  if (message.method === "Runtime.exceptionThrown")
    console.error(message.params.exceptionDetails.exception?.description);
  waiting.get(message.id)?.(message);
  waiting.delete(message.id);
};
const run = async (expression) => {
  const how = { expression, awaitPromise: true, returnByValue: true };
  const { result, exceptionDetails } = await send("Runtime.evaluate", how);
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
  return result.value;
};

let targetId;
try {
  ({ targetId } = await send("Target.createTarget", { url: "about:blank", newWindow: true }));
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  await send("Runtime.enable");
  await send("Page.enable");
  // Nothing is served to anybody else: what this page asks for is answered here.
  await send("Fetch.enable", { patterns: [{ urlPattern: "http://studio.test/*" }] });
  await send("Page.navigate", { url: "http://studio.test/" });
  for (let tries = 0; !(await run("window.ready === true")); tries += 1) {
    if (tries > 60) throw new Error("The studio did not open");
    await sleep(500);
  }
  for (const name of names) {
    const { text, size } = await run(`take(${JSON.stringify(name)})`);
    const bytes = Buffer.from(text, "base64");
    const file = `${name.startsWith("truck-") ? "" : "process-"}${name}.webp`;
    writeFileSync(join(folder, file), bytes);
    console.log(file, size, `${Math.round(bytes.length / 1024)} KB`);
  }
} finally {
  sessionId = undefined;
  if (targetId) await send("Target.closeTarget", { targetId }).catch(() => undefined);
  socket.close();
  chrome?.kill();
}
