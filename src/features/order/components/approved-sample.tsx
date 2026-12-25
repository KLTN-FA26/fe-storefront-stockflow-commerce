"use client";

import Image from "next/image";

import { goodsGround, goodsLook } from "@/components/storefront/desk/goods";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { onTone } from "@/constants/tones";
import { formatDate } from "@/lib/format/date";
import { useSampleMediaLink, type SampleMediaItem } from "@/lib/print-samples";
import { isRemoteImage } from "@/lib/remote-image";

import type { ReactNode } from "react";

/**
 * The print the customer approved, as it came off the press: what is being made now looks like this. A photograph fills
 * its half of the band; a picture cut out of its ground stands on the ground of its goods, as everywhere else.
 */
export function ApprovedSample({
  roundId,
  photo,
  said,
  on,
  children,
}: {
  roundId: string;
  photo: SampleMediaItem;
  said: readonly (string | null | undefined)[];
  /** The day it was approved. */
  on: string | null;
  children: ReactNode;
}) {
  const { data: link, isLoading } = useSampleMediaLink(roundId, photo.id);
  const sizes = "(min-width: 64rem) 34rem, 100vw";
  return (
    <div
      {...onTone(goodsGround(goodsLook(...said), true))}
      className="bg-bg-surface text-ink-primary overflow-hidden rounded-[var(--r-sm)] @2xl:grid @2xl:min-h-72 @2xl:grid-cols-[minmax(0,0.5fr)_minmax(0,0.5fr)]"
    >
      <div className="flex flex-col items-start gap-y-2 p-6 @2xl:py-7 @2xl:pr-0 @2xl:pl-8">
        <h3 className="heading-page text-chapter text-balance">Mẫu in đã duyệt</h3>
        {on ? <p className="text-support tabular-nums">Ngày {formatDate(on)}</p> : null}
        {children}
      </div>
      {link && photo.contentType === "image/jpeg" ? (
        <span className="relative block min-h-64">
          <Image
            src={link}
            alt=""
            fill
            sizes={sizes}
            unoptimized={isRemoteImage(link)}
            className="object-cover"
          />
        </span>
      ) : (
        <GoodsPicture
          said={said}
          src={link}
          pending={isLoading}
          // Beside words alone it may come nearer than among other goods.
          close={1.3}
          sizes={sizes}
          className="h-full min-h-64"
        />
      )}
    </div>
  );
}
