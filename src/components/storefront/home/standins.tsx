import Image from "next/image";

import { cn } from "@/lib/cn";

import { LANDING_ASSETS } from "./data/landing-assets";

/**
 * The page's photographs and document pages by slot. A slot shows its file once `LANDING_ASSETS` marks it ready;
 * until then it stays an empty panel - never a drawing in the picture's place.
 */

export type PhotoSlot = "A2" | "P4" | "P5";

export function AssetSlot({
  id,
  alt,
  className,
}: {
  id: PhotoSlot;
  alt: string;
  className?: string;
}) {
  const asset = LANDING_ASSETS[id];
  if (!asset.ready) return <div className={cn("bg-bg-muted size-full", className)} />;
  return (
    <Image
      src={asset.src}
      alt={alt}
      width={asset.width}
      height={asset.height}
      sizes="100vw"
      className={cn("size-full object-cover", className)}
    />
  );
}

export type SheetKind = "D1" | "D2" | "D3" | "D4";

/** An A4 sheet: the first page of a PDF the system's document code drew, or blank paper until it is supplied. */
export function Sheet({ kind }: { kind: SheetKind }) {
  const asset = LANDING_ASSETS[kind];
  if (!asset.ready) return <div className="size-full bg-white" />;
  return (
    <Image
      src={asset.src}
      alt=""
      width={asset.width}
      height={asset.height}
      sizes="25vw"
      className="size-full object-cover"
    />
  );
}
