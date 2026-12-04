"use client";

import Image from "next/image";
import { X } from "lucide-react";
import { useState } from "react";

import { Alert, ConfirmDialog, Skeleton } from "@/components/shared";

import { describeProjectError } from "../../errors";
import { useDeleteLibraryItem } from "../../library-mutations";
import { libraryActions } from "../../library-rules";
import { useProjectLibrary } from "../../queries";
import { RetryButton } from "../design-list-states";
import type { DesignProject, LibraryImage } from "../../types";
import { LIBRARY_DRAG_TYPE } from "./asset-drag";

const TILE_GRID = "grid grid-cols-2 gap-2";

/** One library image: a button that places it, and a drag source for dropping it on the stage. */
function LibraryTile({
  item,
  disabled,
  onPlace,
  onRemove,
}: {
  item: LibraryImage;
  disabled: boolean;
  onPlace: (itemId: string) => void;
  /** Absent when the library cannot be changed (a closed project). */
  onRemove: (() => void) | undefined;
}) {
  return (
    <div className="group relative">
      <button
        type="button"
        draggable={!disabled}
        aria-label={`Thêm ảnh ${item.name} từ thư viện dự án`}
        title={item.name}
        disabled={disabled}
        onClick={() => onPlace(item.id)}
        onDragStart={(event) => {
          event.dataTransfer.setData(LIBRARY_DRAG_TYPE, item.id);
          event.dataTransfer.effectAllowed = "copy";
        }}
        className="bg-bg-subtle border-border-default hover:border-border-strong focus-visible:ring-accent relative block aspect-square min-h-11 w-full cursor-grab overflow-hidden rounded-[var(--r-md)] border outline-none focus-visible:ring-2 disabled:cursor-default disabled:opacity-50"
      >
        {item.previewUrl ? (
          <Image
            src={item.previewUrl}
            alt=""
            fill
            unoptimized
            draggable={false}
            sizes="7rem"
            className="object-contain p-1.5"
          />
        ) : (
          <span className="text-ink-tertiary absolute inset-0 flex items-center justify-center p-1 text-center text-xs">
            Không xem trước được
          </span>
        )}
      </button>
      {onRemove ? (
        <button
          type="button"
          aria-label={`Xoá ảnh ${item.name} khỏi thư viện dự án`}
          title="Xoá khỏi thư viện"
          onClick={onRemove}
          className="bg-bg-surface/95 border-border-default text-ink-secondary hover:text-danger focus-visible:ring-accent absolute -top-2 -right-2 z-10 flex size-6 items-center justify-center rounded-full border shadow-[var(--sh-sm)] outline-none focus-visible:ring-2"
        >
          <X aria-hidden className="size-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/**
 * "Thư viện dự án" in the Ảnh panel of a design that belongs to a project: the images the project's
 * designs share. Clicking a tile, or dragging it onto the sheet, asks `onPlace` to copy it into
 * this design and place it (a closed project's images can still be placed, A-E2); its ✕ removes it from the library
 * after a confirm (an open project only).
 */
export function ProjectLibraryImages({
  project,
  disabled,
  onPlace,
}: {
  project: Pick<DesignProject, "id" | "status">;
  disabled: boolean;
  onPlace: (itemId: string) => void;
}) {
  const library = useProjectLibrary(project.id);
  const remove = useDeleteLibraryItem(project.id);
  const [removing, setRemoving] = useState<LibraryImage | null>(null);
  const images = library.data?.filter((item): item is LibraryImage => item.kind === "IMAGE");
  const mayRemove = libraryActions(project, images ?? []).remove.allowed;
  return (
    <section aria-label="Thư viện dự án" className="flex flex-col gap-2">
      <h3 className="text-ink-primary text-sm font-semibold">Thư viện dự án</h3>
      {images ? (
        images.length ? (
          <div className={TILE_GRID}>
            {images.map((item) => (
              <LibraryTile
                key={item.id}
                item={item}
                disabled={disabled}
                onPlace={onPlace}
                onRemove={
                  mayRemove
                    ? () => {
                        remove.reset();
                        setRemoving(item);
                      }
                    : undefined
                }
              />
            ))}
          </div>
        ) : (
          <p className="text-ink-tertiary text-sm">
            Thư viện dự án chưa có ảnh nào. Tải ảnh lên ở trang dự án, hoặc lưu ảnh của bản này vào
            thư viện.
          </p>
        )
      ) : library.isError ? (
        <div role="alert" className="flex flex-col items-start gap-2">
          <Alert tone="danger">Chưa tải được thư viện dự án.</Alert>
          <RetryButton onRetry={() => void library.refetch()} retrying={library.isFetching} />
        </div>
      ) : (
        <div aria-hidden className={TILE_GRID}>
          <Skeleton className="aspect-square rounded-[var(--r-md)]" />
          <Skeleton className="aspect-square rounded-[var(--r-md)]" />
        </div>
      )}
      {remove.isError ? (
        <div role="alert">
          <Alert tone="danger">{describeProjectError(remove.error)}</Alert>
        </div>
      ) : null}
      {/* docs 12 BR-18: a design that placed the image keeps its own copy. */}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => (open ? undefined : setRemoving(null))}
        title="Xoá ảnh này?"
        description={`"${removing?.name ?? ""}" sẽ bị xoá khỏi thư viện dự án. Các bản đã dùng ảnh này không bị ảnh hưởng, kể cả bản đã gửi duyệt.`}
        confirmLabel="Xoá"
        cancelLabel="Huỷ"
        onConfirm={() => removing && remove.mutate(removing)}
      />
    </section>
  );
}
