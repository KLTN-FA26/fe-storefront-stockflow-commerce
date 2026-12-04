"use client";

import { useEffect, useState } from "react";

import { Alert } from "@/components/shared";

import { describeDesignError } from "../../errors";
import { useSaveImageToLibrary } from "../../library-mutations";
import { ImageDropzone } from "../image-dropzone";
import type { DesignAsset } from "../../types";
import { placeImage } from "./image-actions";
import { ImageLibrary } from "./image-library";
import { ProjectLibraryImages } from "./project-library-images";
import { useBlackOnly, useEditorState, useStudio } from "./studio-context";
import {
  acceptedFormatNames,
  acceptedFormats,
  UPLOAD_MESSAGES,
  useAssetPicker,
} from "./use-asset-upload";
import { useLibraryPlacement } from "./use-library-placement";
import { usePasteImage } from "./use-paste-image";

/** "PNG, JPG hoặc SVG": the names in order, the last one after "hoặc". */
const formatList = (names: readonly string[]) =>
  names.length > 1 ? `${names.slice(0, -1).join(", ")} hoặc ${names.at(-1)}` : names.join("");

/**
 * The Image/Logo tool's options: a dropzone ("Kéo thả hoặc chọn ảnh") that also takes a paste on
 * the stage while it is open (closed, `ImagePaste` does), the images of the project's library when
 * the design belongs to one ("Thư viện dự án", copied in and placed), else the images already
 * uploaded to this design ("Ảnh của bạn", `ImageLibrary`). A picked, dropped or pasted file is
 * stored, placed on the active surface and copied into the project's library.
 */
const BLACK_ONLY_IMAGE_HINT =
  "Ly này chỉ in màu đen. Nên dùng logo màu đen trên nền trong suốt: ảnh giữ nguyên như bạn tải lên, Điều phối sản xuất kiểm khi duyệt.";

export function ImageToolPanel() {
  const services = useStudio();
  const { design, template, stageRef } = services;
  const readOnly = useEditorState((s) => s.readOnly);
  const surface = useEditorState((s) => s.activeSurface);
  const { pick, busy, error, fail } = useAssetPicker();
  const library = useLibraryPlacement();
  // A refusal belongs to the face it was made on.
  const { clearRefusal } = library;
  useEffect(() => clearRefusal(), [surface, clearRefusal]);

  const project = design.project;
  // shortcut: UI only (2026-12-04) - an upload is stored for the design, then copied into the project's library so every
  // design of the project can use it; the BE could take it into the library at once.
  const toLibrary = useSaveImageToLibrary(project?.id ?? "");
  const [notInLibrary, setNotInLibrary] = useState<string | null>(null);

  const place = (asset: DesignAsset) => {
    if (!placeImage(services, asset)) fail(UPLOAD_MESSAGES.noRoom);
  };
  const placeFromLibrary = async (itemId: string) => {
    fail(null);
    await library.place(itemId); // a refusal is kept by the placement, drop or click alike
  };
  const addFile = async (file: File) => {
    library.clearRefusal();
    setNotInLibrary(null);
    const asset = await pick(file);
    if (!asset) return;
    place(asset);
    if (!project) return;
    // The image is on the design already: a full or closed library only says so, it undoes nothing.
    toLibrary.mutate(
      { designId: design.id, assetId: asset.assetId },
      { onError: (failure) => setNotInLibrary(describeDesignError(failure)) },
    );
  };
  usePasteImage(stageRef, readOnly ? null : (file) => void addFile(file));
  const blackOnly = useBlackOnly();

  return (
    <div className="flex flex-col gap-4">
      {/* kltn-docs 01 §4.10 (2026-12-02): an image is never recoloured; the coordinator judges it at review */}
      {blackOnly ? <Alert tone="info">{BLACK_ONLY_IMAGE_HINT}</Alert> : null}
      <ImageDropzone
        accept={acceptedFormats(template)}
        hint={`${formatList(acceptedFormatNames(template))}, tối đa ${template.maxFileSizeMb} MB. Có thể dán ảnh (Ctrl+V) khi đang chọn khung vẽ.`}
        disabled={readOnly || busy}
        onFile={(file) => void addFile(file)}
        className="min-h-32"
      />
      {busy ? (
        <p role="status" className="text-ink-secondary text-sm">
          Đang tải ảnh lên…
        </p>
      ) : null}
      {(error ?? library.refusal) ? (
        <div role="alert">
          <Alert tone="danger">{error ?? library.refusal}</Alert>
        </div>
      ) : null}
      {notInLibrary ? (
        <Alert tone="warning">
          Ảnh đã đặt vào bản này nhưng chưa vào thư viện dự án: {notInLibrary}
        </Alert>
      ) : null}
      {design.project ? (
        <ProjectLibraryImages
          project={design.project}
          disabled={readOnly || busy || library.pending}
          onPlace={(itemId) => void placeFromLibrary(itemId)}
        />
      ) : null}
      {/* Every upload goes into the project's library: the design's own list would show the same images twice. */}
      {project ? null : (
        <ImageLibrary designId={design.id} disabled={readOnly || busy} onPick={place} />
      )}
    </div>
  );
}
