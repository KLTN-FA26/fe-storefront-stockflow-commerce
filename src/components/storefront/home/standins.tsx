import Image from "next/image";

import { LANDING_ASSETS } from "./data/landing-assets";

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
