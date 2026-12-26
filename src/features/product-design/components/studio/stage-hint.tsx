"use client";

import type { EditorState } from "../../engine";
import { picksElements } from "./selection-frame";
import { useEditorState } from "./studio-context";
import { ViewerHint } from "./viewer-bar";

/** What moves the view: a tool that draws or adds has the drag, or the click, for itself. */
function dragOf({ readOnly, tool }: EditorState): string {
  if (readOnly) return "kéo";
  return picksElements(tool) ? "kéo chỗ trống" : "giữ phím cách rồi kéo";
}

/**
 * What the mouse does on the drawing, in a line over its strip as the 3D view has one; and in `keysId`, for a screen
 * reader, what the keys do.
 */
export function StageHint({ keysId }: { keysId: string }) {
  const drag = useEditorState(dragOf);
  return (
    <>
      <p id={keysId} className="sr-only">
        Mũi tên: dịch phần tử 0,5 mm (giữ Shift: 5 mm). Delete: xóa. Ctrl+D: nhân bản. Ctrl+] và
        Ctrl+[: đưa lên, đưa xuống. Ctrl+Z: hoàn tác. Enter: sửa chữ đang chọn. Esc: bỏ chọn. Lăn
        chuột: phóng to, thu nhỏ. Giữ phím cách hoặc nút giữa của chuột rồi kéo: di chuyển bản vẽ.
      </p>
      <ViewerHint>{`Lăn chuột để phóng to, ${drag} để di chuyển`}</ViewerHint>
    </>
  );
}
