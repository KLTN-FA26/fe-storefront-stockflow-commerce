"use client";

import { useCallback } from "react";

import { cn } from "@/lib/cn";

/** A chosen picture before it is sent, drawn from the customer's own disk. */
export function FilePicture({
  file,
  label,
  whole = false,
  className,
}: {
  file: File;
  label: string;
  /** In its own proportions, for a given height; else it fills the box. */
  whole?: boolean;
  className?: string;
}) {
  // The address of the file lives exactly as long as the box that shows it, so nothing is left behind in the browser.
  const draw = useCallback(
    (box: HTMLSpanElement | null) => {
      if (!box || typeof URL.createObjectURL !== "function") return;
      const url = URL.createObjectURL(file);
      box.style.backgroundImage = `url("${url}")`;
      const probe = whole ? new Image() : null;
      if (probe) {
        probe.onload = () => {
          box.style.width = "auto";
          box.style.aspectRatio = `${probe.naturalWidth} / ${probe.naturalHeight}`;
        };
        probe.src = url;
      }
      return () => URL.revokeObjectURL(url);
    },
    [file, whole],
  );
  return (
    <span
      ref={draw}
      role="img"
      aria-label={label}
      className={cn("bg-bg-muted block bg-cover bg-center", className)}
    />
  );
}
