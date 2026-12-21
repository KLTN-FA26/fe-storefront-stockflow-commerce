"use client";

import { Alert } from "@/components/shared";

import { facePrinted } from "../../engine";
import { useEditorState, useStudio } from "./studio-context";

export const UNPRINTED_FACE_NOTE =
  "Mặt này không in với cách in đã chọn. Nội dung đặt ở đây sẽ bị chặn khi gửi duyệt: chuyển sang mặt được in hoặc đổi cách in.";

/**
 * Above the canvas when the open face is one the chosen layout leaves out (a bag's back on one side, its gussets on one
 * or two sides): the customer sees it before placing anything, not only at the check (`SURFACE_NOT_IN_LAYOUT`). The face
 * stays open, so content left there from an earlier layout can still be moved or removed.
 */
export function UnprintedFaceNote() {
  const { template } = useStudio();
  const code = useEditorState((s) => s.activeSurface);
  const layout = useEditorState((s) => s.document.print?.layout);
  if (facePrinted(layout, code, template.model.kind === "parametric-cup")) return null;
  return (
    <Alert tone="warning" className="mx-3 mt-3 shrink-0">
      {UNPRINTED_FACE_NOTE}
    </Alert>
  );
}
