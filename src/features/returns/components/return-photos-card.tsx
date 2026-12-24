"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";

import { toast } from "@/components/shared/Toast";
import { EvidenceUploader } from "@/components/storefront/evidence-uploader";
import { Button } from "@/components/ui/button";
import {
  RETURN_PHOTO_MAX_COUNT,
  RETURN_PHOTO_TYPES,
  acceptsPhotos,
  describeEvidenceRefusal,
  describeReturnError,
  evidenceItemView,
  getReturnPhotoLink,
  useEvidenceUploads,
  type CustomerReturn,
} from "@/lib/returns";

import { CARD } from "./return-detail-sections";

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
 * Ảnh vấn đề khách đã gửi; thêm ảnh — và thử lại ảnh chưa tải được lúc gửi yêu cầu — khi yêu cầu
 * còn chờ duyệt hoặc đã duyệt và đang chờ hàng về (`acceptsPhotos`, như BE nhận). Sales duyệt và
 * đề nghị hoàn tiền dựa trên ảnh; BE cần ít nhất một ảnh trước khi duyệt (`RETURN_EVIDENCE_REQUIRED`).
 */
export function ReturnPhotosCard({ request }: { request: CustomerReturn }) {
  const photos = request.evidence ?? [];
  const [picked, setPicked] = useState<File[]>([]);
  const [opening, setOpening] = useState<string | null>(null);
  // A thumbnail whose file does not load falls back to the icon, never to the browser's broken picture.
  const [broken, setBroken] = useState<ReadonlySet<string>>(new Set());
  const uploads = useEvidenceUploads();
  // Photos still on their way or failed hold a place too: the BE counts what is attached.
  const unsettled = uploads.items.filter((item) => item.status !== "done");
  const room = Math.max(RETURN_PHOTO_MAX_COUNT - photos.length - unsettled.length, 0);
  const canAdd = acceptsPhotos(request.status) && room > 0;

  const open = async (evidenceId: string) => {
    setOpening(evidenceId);
    try {
      window.open(
        await getReturnPhotoLink(request.id, evidenceId),
        "_blank",
        "noopener,noreferrer",
      );
    } catch (error) {
      toast.error("Không mở được ảnh", describeReturnError(error));
    } finally {
      setOpening(null);
    }
  };

  const send = async () => {
    const files = picked;
    setPicked([]);
    const summary = await uploads.start(request.id, files);
    if (summary.remaining === 0) toast.success("Đã thêm ảnh");
  };

  if (photos.length === 0 && !canAdd && unsettled.length === 0) return null;

  return (
    <section className={`${CARD} space-y-3`} aria-labelledby="return-photos-heading">
      <h2
        id="return-photos-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        Ảnh vấn đề
      </h2>
      {photos.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((photo) => (
            <li key={photo.id}>
              <Button
                type="button"
                variant="outline"
                className="border-border-default relative aspect-square size-full min-h-11 overflow-hidden rounded-[var(--r-md)] p-0"
                disabled={opening === photo.id}
                aria-label={`Xem ảnh ${photo.originalName ?? ""}`.trim()}
                onClick={() => void open(photo.id)}
              >
                {photo.thumbnailUrl && !broken.has(photo.id) ? (
                  <Image
                    src={photo.thumbnailUrl}
                    alt={photo.originalName ?? "Ảnh vấn đề"}
                    fill
                    unoptimized
                    sizes="8rem"
                    className="object-cover"
                    onError={() => setBroken((now) => new Set([...now, photo.id]))}
                  />
                ) : (
                  <ImageIcon aria-hidden className="text-ink-tertiary size-6" />
                )}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-secondary text-sm">
          Chưa có ảnh nào. Sale cần ít nhất một ảnh của vấn đề để duyệt yêu cầu.
        </p>
      )}
      {canAdd || unsettled.length > 0 ? (
        <div className="space-y-3">
          <EvidenceUploader
            items={[
              ...unsettled.map(evidenceItemView),
              ...picked.map((file) => ({ key: keyOf(file), file, status: "ready" as const })),
            ]}
            onAdd={
              acceptsPhotos(request.status)
                ? (added) => setPicked([...picked, ...added])
                : undefined
            }
            onRemove={(key) => {
              setPicked(picked.filter((file) => keyOf(file) !== key));
              uploads.discard(key);
            }}
            onRetry={(key) => void uploads.retry(request.id, key)}
            max={Math.max(RETURN_PHOTO_MAX_COUNT - photos.length, 0)}
            accept={RETURN_PHOTO_TYPES}
            validate={describeEvidenceRefusal}
            label="Thêm ảnh"
            hint="JPEG, PNG hoặc WebP, mỗi ảnh tối đa 15 MB. Hiện chưa nhận video."
            disabled={uploads.busy}
          />
          {picked.length > 0 ? (
            <Button
              type="button"
              className="min-h-11 rounded-[var(--r-md)] px-5"
              disabled={uploads.busy}
              onClick={() => void send()}
            >
              {uploads.busy ? "Đang tải ảnh..." : `Gửi ${picked.length} ảnh`}
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
