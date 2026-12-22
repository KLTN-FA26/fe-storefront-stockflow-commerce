"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { ARTWORK_ASPECT, drawCupArtwork } from "./cup-demo-artwork";
import { LANDING_ASSETS } from "./data/landing-assets";
import type { ProductLook } from "./data/product-looks";
import { useShopName } from "./shop-name";
import { drawPrinted } from "./showcase-print";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
const WIDTH = 1672;
const HEIGHT = 941;

/**
 * The belt on its photograph (the empty-belt plate, in its own pixels). Everything on a belt that runs away from
 * the lens shrinks towards one point; a thing at distance `z` (1 at the near roller) stands at
 * `VANISH + (near - VANISH) / z` and is `1 / z` of its near size.
 */
const VANISH = { x: 1764, y: 152 } as const;
const NEAR = {
  centre: { x: 452, y: 806 },
  left: { x: 236, y: 770 },
  right: { x: 716, y: 852 },
  /** A cup's height in pixels at the near roller. */
  cup: 330,
} as const;
/** Cups come out from under the machine here and stand this far apart. */
/**
 * The window is wider than the photograph, which gives up height: it keeps its upper part, so the belt runs out of
 * the bottom of the frame and its end roller, where a cup would have nowhere to go, is never in view.
 */
const KEEP = "50% 30%";
const FAR = 6.2;
const SPACING = 0.64;
/** Distances a second on the belt's gentle run; scrolling pushes it along a little. */
const SPEED = 0.2;

/** The cut-out cup of the belt, seen a little from above: its printable wall, in shares of the picture. */
const BELT_CUP: ProductLook = {
  picture: "C5",
  surface: "paper",
  flat: "#f1efe9",
  shape: "CUP",
  wall: {
    top: 0.13,
    bottom: 0.98,
    leftTop: 0.015,
    rightTop: 0.985,
    leftBottom: 0.165,
    rightBottom: 0.835,
  },
};

const at = (near: { x: number; y: number }, z: number) => ({
  x: VANISH.x + (near.x - VANISH.x) / z,
  y: VANISH.y + (near.y - VANISH.y) / z,
});

/**
 * The cup line of the plant, moving: finished cups - carrying the name the visitor typed at the top of the page -
 * come out of the machine on the belt towards the lens. Nothing is printed here; the belt only carries. Cups, their
 * shadows and the belt's own run are drawn over the photograph of the empty belt; scale, sharpness and light follow
 * the distance. It runs only while it is on screen; for a visitor who asked for less motion, and until the pictures
 * have arrived, the still photograph of the line stands.
 */
export function Conveyor({ alt }: { alt: string }) {
  const still = LANDING_ASSETS.A2;
  const belt = LANDING_ASSETS.P10;
  const cup = LANDING_ASSETS.C5;
  const { name, ink } = useShopName();
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [running, setRunning] = useState(false);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [beltReady, setBeltReady] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const printed = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const node = host.current;
    if (!node || !belt.ready || !cup.ready || window.matchMedia(REDUCED_MOTION).matches) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setRunning(true);
          setOnScreen(entry.isIntersecting);
        }
      },
      { rootMargin: "200px 0px" },
    );
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [belt.ready, cup.ready]);

  useEffect(() => {
    if (!running) return;
    const image = new window.Image();
    image.onload = () => setPhoto(image);
    image.src = cup.src;
  }, [running, cup.src]);

  // The printed cup, drawn once for the name and the colour.
  useEffect(() => {
    if (!photo || !ink) return;
    const band = document.createElement("canvas");
    band.width = 1000;
    band.height = Math.round(1000 / ARTWORK_ASPECT);
    drawCupArtwork(band, ink, name);
    const sprite = document.createElement("canvas");
    sprite.width = 400;
    sprite.height = Math.round((400 * cup.height) / cup.width);
    drawPrinted(sprite, photo, BELT_CUP, band, 0);
    printed.current = sprite;
  }, [photo, ink, name, cup.height, cup.width]);

  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx || !photo || !beltReady || !onScreen) return;
    let frame = 0;
    let last = performance.now();
    let travelled = 0;
    let push = 0;
    let scrolled = window.scrollY;
    const wide = (NEAR.cup * photo.naturalWidth) / photo.naturalHeight;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // Scrolling hurries the belt for a moment.
      const moved = Math.abs(window.scrollY - scrolled);
      scrolled = window.scrollY;
      push += (Math.min(1.2, moved * 0.02) - push) * Math.min(1, dt * 6);
      travelled += dt * SPEED * (1 + push * 2.5);
      ctx.clearRect(0, 0, WIDTH, HEIGHT);

      // The belt's run: faint marks across it, carried at the cups' speed.
      ctx.lineCap = "round";
      for (let z = 1 - (travelled % (SPACING / 2)); z < FAR; z += SPACING / 2) {
        if (z < 0.86) continue;
        const a = at(NEAR.left, z);
        const b = at(NEAR.right, z);
        ctx.strokeStyle = `rgba(255,255,255,${0.085 * Math.min(1, (FAR - z) / 2)})`;
        ctx.lineWidth = 5 / z;
        ctx.beginPath();
        ctx.moveTo(a.x + (b.x - a.x) * 0.04, a.y + (b.y - a.y) * 0.04);
        ctx.lineTo(a.x + (b.x - a.x) * 0.96, a.y + (b.y - a.y) * 0.96);
        ctx.stroke();
      }

      // The cups, the far ones first.
      const first = 0.7 + SPACING - (travelled % SPACING);
      const count = Math.ceil((FAR - first) / SPACING);
      for (let i = count; i >= 0; i -= 1) {
        const z = first + i * SPACING;
        if (z > FAR) continue;
        const foot = at(NEAR.centre, z);
        const high = NEAR.cup / z;
        const across = wide / z;
        // Out of the machine's shade at the far end; past the lens at the near one.
        const shown = Math.min(1, (FAR - z) / 0.7, (z - 0.7) / 0.12);
        if (shown <= 0) continue;
        ctx.save();
        ctx.globalAlpha = shown;
        // Its shadow on the belt, thrown a little to the right.
        const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, across * 0.62);
        shade.addColorStop(0, "rgba(0,0,0,0.6)");
        shade.addColorStop(1, "rgba(0,0,0,0)");
        ctx.translate(foot.x + across * 0.08, foot.y - high * 0.015);
        ctx.scale(1, 0.3);
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.arc(0, 0, across * 0.62, 0, Math.PI * 2);
        ctx.fill();
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        // The lens is sharp near the middle of the belt; far cups stand in the machine's dimmer light.
        const soft = Math.max(0, z - 3.2) * 0.7 + Math.max(0, 1.5 - z) * 2.4;
        ctx.filter = `blur(${soft.toFixed(2)}px) brightness(${(1.02 - Math.min(0.34, (z - 1) * 0.075)).toFixed(3)})`;
        const x = foot.x - across / 2;
        const y = foot.y - high * 0.975;
        ctx.drawImage(printed.current ?? photo, x, y, across, high);
        ctx.restore();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [photo, beltReady, onScreen]);

  const live = running && beltReady && photo !== null;
  return (
    <div ref={host} className="relative h-full w-full">
      {still.ready ? (
        <Image
          src={still.src}
          alt={alt}
          width={still.width}
          height={still.height}
          sizes="100vw"
          className="h-full w-full object-cover"
        />
      ) : null}
      {running ? (
        <div
          aria-hidden
          className="absolute inset-0 transition-opacity duration-700"
          style={{ opacity: live ? 1 : 0 }}
        >
          <Image
            src={belt.src}
            alt=""
            width={belt.width}
            height={belt.height}
            sizes="100vw"
            className="h-full w-full object-cover"
            style={{ objectPosition: KEEP }}
            onLoad={() => setBeltReady(true)}
          />
          <canvas
            ref={canvas}
            width={WIDTH}
            height={HEIGHT}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ objectPosition: KEEP }}
          />
        </div>
      ) : null}
    </div>
  );
}
