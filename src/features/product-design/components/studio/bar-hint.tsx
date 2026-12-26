"use client";

import { takesPng } from "../../engine";
import { BarDivider } from "./bar-controls";
import { CopyToFace } from "./copy-to-face";
import { InkMode } from "./ink-mode";
import { OneInkFailure } from "./one-ink-failure";
import { useEditorState, useStudio } from "./studio-context";

/**
 * The context bar with nothing selected, for what concerns the whole design: how many colours it is printed in, "Sao
 * chép sang mặt khác" for the active face where the template has another one, and a one-line hint. An image whose
 * picture in one ink could not be stored is told of here too: nobody would find out which one to select.
 */
export function BarHint() {
  const { template } = useStudio();
  const readOnly = useEditorState((s) => s.readOnly);
  return (
    <>
      {takesPng(template) ? (
        <>
          <InkMode />
          {readOnly ? null : <OneInkFailure />}
          <BarDivider />
        </>
      ) : null}
      <fieldset disabled={readOnly} className="m-0 shrink-0 border-0 p-0">
        <CopyToFace compact />
      </fieldset>
      <p className="text-ink-tertiary min-w-0 truncate text-sm">
        Chọn một phần tử trên khung vẽ hoặc trong Lớp để chỉnh thuộc tính.
      </p>
    </>
  );
}
