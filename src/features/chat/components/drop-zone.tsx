"use client";

import { useRef, useState } from "react";

import { cn } from "@/lib/cn";

import type { ComponentProps } from "react";

const carriesFiles = (types: readonly string[]) => types.includes("Files");

/** The whole talk takes a file dropped on it; while one is held over it, it says so. */
export function DropZone({
  onFiles,
  className,
  children,
  ...section
}: ComponentProps<"section"> & {
  /** Absent where nothing can be sent: the browser then does what it always does with a dropped file. */
  onFiles?: ((files: FileList) => void) | undefined;
  "data-alone"?: "" | undefined;
}) {
  // Moving over a child leaves and enters again: counted, so the sign does not flicker.
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const end = () => {
    depth.current = 0;
    setOver(false);
  };
  return (
    <section
      {...section}
      className={cn("relative", className)}
      onDragEnter={(event) => {
        if (!onFiles || !carriesFiles(event.dataTransfer.types)) return;
        depth.current += 1;
        setOver(true);
      }}
      onDragLeave={() => {
        depth.current -= 1;
        if (depth.current <= 0) end();
      }}
      onDragOver={(event) => {
        if (onFiles && carriesFiles(event.dataTransfer.types)) event.preventDefault();
      }}
      onDrop={(event) => {
        if (!onFiles || event.dataTransfer.files.length === 0) return;
        event.preventDefault();
        end();
        onFiles(event.dataTransfer.files);
      }}
    >
      {children}
      {over ? (
        <div className="bg-bg-surface/95 pointer-events-none absolute inset-3 z-10 flex items-center justify-center rounded-[var(--r-md)] border-2 border-dashed border-current">
          <p className="text-sub font-semibold">Thả tệp vào đây</p>
        </div>
      ) : null}
    </section>
  );
}
