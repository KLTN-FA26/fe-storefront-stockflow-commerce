"use client";

import { useState, type Ref } from "react";

import { toast } from "@/components/shared/Toast";
import { EvidenceUploader } from "@/components/storefront/evidence-uploader";
import { EVIDENCE_GROUND } from "@/components/storefront/evidence-uploader-item";
import { PhotoGallery } from "@/components/storefront/print-sample-media/photo-gallery";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  RETURN_PHOTO_MAX_COUNT,
  RETURN_PHOTO_TYPES,
  RETURN_REASON_LABEL,
  acceptsPhotos,
  describeEvidenceRefusal,
  evidenceItemView,
  useEvidenceUploads,
  type CustomerReturn,
} from "@/lib/returns";

import { ReturnPhotoFull, ReturnPhotoTile } from "./return-photo";

/** A stable key per picked file, so a preview survives the removal of another one. */
const fileKeys = new WeakMap<File, string>();
let fileSequence = 0;
function keyOf(file: File): string {
  let key = fileKeys.get(file);
  if (!key) {
    key = `picked-${++fileSequence}`;
    fileKeys.set(file, key);
  }
  return key;
}

/**
 * The photos of the claim. More of them, and those that failed as the request was sent, can be added while it waits for
 * approval or for the goods (`acceptsPhotos`, as the BE takes them): Sales decide on what they show.
 */
function ClaimPhotos({ request }: { request: CustomerReturn }) {
  const photos = request.evidence ?? [];
  const [picked, setPicked] = useState<File[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const uploads = useEvidenceUploads();
  // Photos still on their way or failed hold a place too: the BE counts what is attached.
  const unsettled = uploads.items.filter((item) => item.status !== "done");
  const accepts = acceptsPhotos(request.status);
  const labelOf = (index: number) => `Ảnh ${index + 1}`;

  const send = async () => {
    const files = picked;
    setPicked([]);
    const summary = await uploads.start(request.id, files);
    if (summary.remaining === 0) toast.success("Đã thêm ảnh");
  };

  if (photos.length === 0 && !accepts && unsettled.length === 0) return null;
  const tiles = photos.map((photo, index) => (
    <ReturnPhotoTile
      key={photo.id}
      photo={photo}
      label={labelOf(index)}
      onOpen={() => setOpen(index)}
    />
  ));

  return (
    <>
      {accepts || unsettled.length > 0 ? (
        <EvidenceUploader
          before={tiles.length > 0 ? tiles : undefined}
          taken={photos.length}
          items={[
            ...unsettled.map(evidenceItemView),
            ...picked.map((file) => ({ key: keyOf(file), file, status: "ready" as const })),
          ]}
          onAdd={accepts ? (added) => setPicked([...picked, ...added]) : undefined}
          onRemove={(key) => {
            setPicked(picked.filter((file) => keyOf(file) !== key));
            uploads.discard(key);
          }}
          onRetry={(key) => void uploads.retry(request.id, key)}
          max={RETURN_PHOTO_MAX_COUNT}
          accept={RETURN_PHOTO_TYPES}
          validate={describeEvidenceRefusal}
          label="Thêm ảnh"
          hint="JPEG, PNG hoặc WebP, mỗi ảnh tối đa 15 MB."
          disabled={uploads.busy}
        />
      ) : (
        <ul
          aria-label="Ảnh của yêu cầu"
          className={cn("grid gap-3", photos.length > 1 && "grid-cols-2 sm:grid-cols-3")}
        >
          {tiles}
        </ul>
      )}
      {picked.length > 0 ? (
        // On the lower edge of the window: the photos just picked are tall, and may push their button out of it.
        <div
          data-bottom-bar=""
          className="bg-bg-surface border-border-default sticky bottom-0 mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t py-4"
        >
          <Button type="button" disabled={uploads.busy} onClick={() => void send()}>
            {uploads.busy ? "Đang tải ảnh..." : `Gửi ${picked.length} ảnh`}
          </Button>
          <p className="text-note text-ink-secondary">Ảnh mới chọn chưa được gửi.</p>
        </div>
      ) : null}
      <PhotoGallery
        title="Ảnh của yêu cầu trả hàng"
        tone={EVIDENCE_GROUND}
        items={photos.map(({ id }, index) => ({ id, label: labelOf(index) }))}
        index={open}
        onIndexChange={setOpen}
      >
        {(index, sizes, glass) => {
          const photo = photos[index];
          return photo ? (
            <ReturnPhotoFull
              returnId={request.id}
              photoId={photo.id}
              label={labelOf(index)}
              sizes={sizes}
              glass={glass}
            />
          ) : null;
        }}
      </PhotoGallery>
    </>
  );
}

/** What the customer reported: the fault, in their words, and the photos that show it. */
export function ReturnClaim({ ref, request }: { ref?: Ref<HTMLElement>; request: CustomerReturn }) {
  const description = request.description?.trim();
  // One photo and no more to come: the words stand beside it, not over an empty half of the page.
  const one = request.evidence?.length === 1 && !acceptsPhotos(request.status);
  return (
    <section
      ref={ref}
      aria-labelledby="return-claim-heading"
      className={cn(
        "scroll-mt-[calc(var(--header-h)+1.5rem)] space-y-6",
        one && "gap-x-10 sm:grid sm:grid-cols-[1fr_2fr] sm:items-center sm:space-y-0",
      )}
    >
      <div className={cn("min-w-0", one && "sm:order-last")}>
        <h2 id="return-claim-heading" className="text-section font-semibold">
          {RETURN_REASON_LABEL[request.reasonCode]}
        </h2>
        {description ? (
          <p className="text-read mt-1 max-w-[40em] text-pretty break-words whitespace-pre-line">
            {description}
          </p>
        ) : null}
      </div>
      <div className="min-w-0">
        <ClaimPhotos request={request} />
      </div>
    </section>
  );
}
