import Image from "next/image";
import { Palette } from "lucide-react";

import { isRemoteImage } from "@/lib/remote-image";

/** A product's picture in the dialog that starts a design, or a placeholder when it has none. */
export function Thumbnail({ src, alt }: { src: string | null; alt: string }) {
  if (src) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        unoptimized={isRemoteImage(src) || src.startsWith("blob:")}
        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
        className="object-contain p-4"
      />
    );
  }
  return (
    <span className="text-ink-tertiary text-note absolute inset-0 flex flex-col items-center justify-center gap-1">
      <Palette className="size-6" aria-hidden="true" />
      Chưa có bản xem trước
    </span>
  );
}
