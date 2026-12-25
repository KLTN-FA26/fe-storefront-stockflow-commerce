"use client";

import { useEffect, useId, useRef } from "react";

import type { PixelImage } from "../../engine";
import { REMOVE_BACKGROUND_LABELS as L } from "../../remove-background-labels";

/** The cut image over a checkerboard, which shows through where it is see-through. */
export function CutoutPreview({ image }: { image: PixelImage }) {
  const squares = `${useId()}-squares`;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    canvasRef.current
      ?.getContext("2d")
      ?.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
  }, [image]);
  return (
    <div className="border-border-default relative flex h-72 items-center justify-center overflow-hidden rounded-[var(--r-md)] border p-2">
      <svg aria-hidden className="absolute inset-0 size-full">
        <defs>
          <pattern id={squares} width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M0 0h16v16H0z" className="fill-bg-surface" />
            <path d="M0 0h8v8H0zM8 8h8v8H8z" className="fill-border-default" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${squares})`} />
      </svg>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={L.preview}
        width={image.width}
        height={image.height}
        className="relative max-h-full max-w-full"
      />
    </div>
  );
}
