"use client";

import type { ToolId } from "../../engine";
import { BackgroundToolPanel } from "./background-tool-panel";
import { BrushToolPanel } from "./brush-tool-panel";
import { ImageToolPanel } from "./image-tool-panel";
import { SamplePanel } from "./sample-panel";
import { ShapeToolPanel } from "./shape-tool-panel";
import { TextToolPanel } from "./text-tool-panel";

/** The options of `tool`, the content of the panel's "tool" item. */
export function ToolOptions({ tool }: { tool: ToolId }) {
  switch (tool) {
    case "select":
      return (
        <p className="text-ink-tertiary text-sm">
          Chọn một phần tử trên khung vẽ để di chuyển, xoay hoặc đổi kích thước.
        </p>
      );
    case "sample":
      return <SamplePanel />;
    case "image":
      return <ImageToolPanel />;
    case "text":
      return <TextToolPanel />;
    case "shape":
      return <ShapeToolPanel />;
    case "brush":
      return <BrushToolPanel mode="brush" />;
    case "eraser":
      return <BrushToolPanel mode="eraser" />;
    case "background":
      return <BackgroundToolPanel />;
  }
}
