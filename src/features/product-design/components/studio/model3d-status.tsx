"use client";

import { useCallback, useState } from "react";

import { fileOfLink, type EditorController, type Model3dRef } from "../../engine";
import { ViewNote } from "./view-note";

/**
 * What the quiet line says while a `.glb` loads. When it fails the viewer shows the code-built model, which is a
 * preview too: no sentence about a "replacement model" (the customer cannot act on it), nothing is said.
 */
export const MODEL3D_MESSAGES = {
  loading: "Đang tải mô hình 3D…",
  failed: null,
} as const;

type Model3dStatus = "loading" | "ready" | "failed";

/** One reported status, kept with the editor and file it was reported for. */
type Report = { editor: EditorController; model3d: Model3dRef | null; status: Model3dStatus };

/** Whether two links lead to one file, whose meshes carry the same print areas. */
const isSameModel = (a: Model3dRef | null, b: Model3dRef | null) =>
  a !== null &&
  b !== null &&
  fileOfLink(a.url) === fileOfLink(b.url) &&
  JSON.stringify(a.surfaces) === JSON.stringify(b.surfaces);

/**
 * The `.glb` the 3D view is built with, and the line's text for the viewer's `model3d` events (`report` is the
 * listener's callback). Every read of the product (coming back to the window is one) signs another link to the same
 * file: the view stays as the customer left it on the one it has, unless that failed. A status counts only for the
 * editor and file it was reported for: when either changes under a mounted viewer (and the new one has no file to load,
 * so no new event), the old line is gone, not stale.
 */
export function useModel3dStatus(editor: EditorController, latest: Model3dRef | null) {
  const [model3d, setModel3d] = useState(latest);
  const [report, setReport] = useState<Report | null>(null);
  const reportStatus = useCallback(
    (status: Model3dStatus) => setReport({ editor, model3d, status }),
    [editor, model3d],
  );
  const status = report?.editor === editor && report.model3d === model3d ? report.status : "ready";
  if (latest !== model3d && (status === "failed" || !isSameModel(latest, model3d))) {
    setModel3d(latest);
  }
  const message = status === "ready" ? null : MODEL3D_MESSAGES[status];
  return { model3d, message, report: reportStatus };
}

/** Says in the 3D view that the real model is on its way (`ViewNote`). */
export function Model3dStatusLine({ message }: { message: string | null }) {
  return <ViewNote text={message} />;
}
