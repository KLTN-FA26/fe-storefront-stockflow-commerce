import Image from "next/image";

import { cn } from "@/lib/cn";

import css from "./truck.module.css";
import "./content/motion.css";

import type { CSSProperties } from "react";

/** The truck's picture, and where its rims are on it: they turn about these points (scripts/render-process-things.mjs says them). */
const TRUCK = { src: "/print/truck-side.webp", width: 2400, height: 1058 } as const;
const RIM = 192;
const RIMS = [
  { src: "/print/truck-rim-front.webp", x: 391.2, y: 914 },
  { src: "/print/truck-rim-rear.webp", x: 1735.2, y: 914 },
] as const;
const RADIUS = 142;

const share = (value: number, of: number) => `${((value / of) * 100).toFixed(3)}%`;

/** What it still rolls when it is first seen, of its own length, and how far its wheels turn on that way. */
const WAY = 0.115;
const ROLLING = {
  "--m-way": `${WAY * 100}%`,
  "--m-roll": `${((WAY * TRUCK.width) / RADIUS) * (180 / Math.PI)}deg`,
} as CSSProperties;

/** The company's own truck from the side, its nose to the left, coming to a stand on its wheels. `className` places it. */
export function Truck({
  alt = "",
  sizes,
  eager = false,
  className,
  rimClassName,
}: {
  alt?: string;
  sizes: string;
  /** The first picture of its page: fetched before anything else. */
  eager?: boolean;
  className?: string | undefined;
  rimClassName?: string | undefined;
}) {
  const loading = eager ? "eager" : "lazy";
  return (
    <div className={cn("m-brake", className)} style={ROLLING}>
      <Image
        src="/print/truck-side-shadow.webp"
        alt=""
        width={1390}
        height={85}
        loading={loading}
        unoptimized
        className={css.shadow}
      />
      <Image
        {...TRUCK}
        alt={alt}
        loading={loading}
        fetchPriority={eager ? "high" : "auto"}
        sizes={sizes}
        className="relative h-auto w-full"
      />
      {RIMS.map(({ src, x, y }) => (
        <span
          key={src}
          className={cn(css.rim, rimClassName)}
          style={{
            left: share(x - RIM / 2, TRUCK.width),
            top: share(y - RIM / 2, TRUCK.height),
            width: share(RIM, TRUCK.width),
          }}
        >
          <Image
            src={src}
            alt=""
            width={RIM}
            height={RIM}
            loading={loading}
            className="m-wheel h-auto w-full"
          />
        </span>
      ))}
    </div>
  );
}
