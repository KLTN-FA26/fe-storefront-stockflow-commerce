"use client";

import Image from "next/image";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useAttachmentLink } from "../queries";

import type { ChatAttachment } from "../types";
import type { ReactNode } from "react";

/** A picture lies in the talk as a print with its white border, whatever it shows and whatever its ground. */
export const printSheet =
  "bg-bg-surface block max-w-full rounded-[var(--r-sm)] p-2 shadow-[var(--sh-leaf)]";

/**
 * A picture in the talk, large enough to judge a print by, drawn from its 10-minute link (C7); a click opens it larger,
 * with the file to take home. No link (an error) keeps the plain file.
 */
export function AttachmentImage({
  conversationId,
  file,
  fallback,
}: {
  conversationId: string;
  file: ChatAttachment;
  fallback: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const link = useAttachmentLink(conversationId, file.id);
  const { refetch } = link;
  const name = file.fileName ?? "Ảnh đính kèm";
  const url = link.data?.url;
  if (link.isPending) {
    return (
      <span data-sheet="" aria-hidden="true" className={printSheet}>
        <span className="bg-bg-muted block h-72 w-80 max-w-full animate-pulse motion-reduce:animate-none" />
      </span>
    );
  }
  if (!url) return <>{fallback}</>;

  return (
    <>
      <button
        type="button"
        data-sheet=""
        onClick={() => {
          setOpen(true);
          // The link the picture was drawn from may be older than its 10 minutes: the dialog gets a fresh one.
          void refetch();
        }}
        aria-label={`Xem ảnh ${name}`}
        className={`${printSheet} cursor-zoom-in`}
      >
        {/* A short-lived address on another host: nothing to optimise or cache. Its height is fixed, so the talk does
            not jump when it comes. */}
        <Image
          src={url}
          alt={name}
          width={640}
          height={576}
          unoptimized
          loading="lazy"
          className="h-72 w-auto max-w-full object-contain"
        />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="truncate pr-8">{name}</DialogTitle>
            <DialogDescription className="sr-only">Xem ảnh đính kèm</DialogDescription>
          </DialogHeader>
          <div className="relative h-[64dvh] w-full" aria-busy={link.isFetching || undefined}>
            <Image src={url} alt={name} fill unoptimized className="object-contain" />
          </div>
          <Button asChild variant="outline" className="justify-self-start">
            <a href={url} target="_blank" rel="noopener noreferrer" download={name}>
              Tải ảnh
            </a>
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
