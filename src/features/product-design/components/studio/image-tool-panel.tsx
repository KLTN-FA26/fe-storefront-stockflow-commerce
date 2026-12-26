"use client";

import { useEffect } from "react";

import { Alert } from "@/components/shared";

import { ImageDropzone } from "../image-dropzone";
import { BlankTemplateButton } from "./blank-template-button";
import { FILL_FACE_LABEL } from "./fit-labels";
import { ImageLibrary } from "./image-library";
import { ProjectLibraryImages } from "./project-library-images";
import { useEditorState, useStudio } from "./studio-context";
import { TargetNote } from "./target-note";
import { useAddImageFile } from "./use-add-image-file";
import { acceptedFormatNames, acceptedFormats } from "./use-asset-upload";
import { useLibraryPlacement } from "./use-library-placement";
import { usePasteImage } from "./use-paste-image";
import { SourceFilesSection } from "./source-files-section";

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
export function ImageToolPanel() {
  const { design, template, stageRef } = useStudio();
  const readOnly = useEditorState((s) => s.readOnly);
  const surface = useEditorState((s) => s.activeSurface);
  const { add, place, busy, error, notInLibrary, forget } = useAddImageFile();
  const library = useLibraryPlacement();
  // A refusal belongs to the face it was made on.
  const { clearRefusal } = library;
  useEffect(() => clearRefusal(), [surface, clearRefusal]);

  const placeFromLibrary = async (itemId: string) => {
    forget();
    await library.place(itemId); // a refusal is kept by the placement, drop or click alike
  };
  const addFile = async (file: File) => {
    library.clearRefusal();
    await add(file);
  };
  usePasteImage(stageRef, readOnly ? null : (file) => void addFile(file));

  return (
    <div className="flex flex-col gap-4">
      <TargetNote what="Ảnh" />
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
      {notInLibrary ? <Alert tone="warning">{notInLibrary}</Alert> : null}
      {design.project ? (
        <ProjectLibraryImages
          project={design.project}
          disabled={readOnly || busy || library.pending}
          onPlace={(itemId) => void placeFromLibrary(itemId)}
        />
      ) : null}
      {/* Every upload goes into the project's library: the design's own list would show the same images twice. */}
      {design.project ? null : (
        <ImageLibrary
          designId={design.id}
          disabled={readOnly || busy}
          onPick={(asset) => void place(asset)}
        />
      )}
      <section aria-label="Vẽ bằng phần mềm khác" className="flex flex-col gap-2">
        <h3 className="text-ink-primary text-sm font-semibold">Vẽ bằng phần mềm khác</h3>
        <p className="text-ink-secondary text-xs">
          Tải khuôn đúng cỡ từng mặt, vẽ trên Canva, Illustrator hoặc Photoshop, rồi thêm ảnh vào
          đây và bấm “{FILL_FACE_LABEL}”.
        </p>
        <BlankTemplateButton />
      </section>
      <SourceFilesSection />
    </div>
  );
}
