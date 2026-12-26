import {
  Brush,
  Eraser,
  ImagePlus,
  LayoutTemplate,
  MousePointer2,
  PaintBucket,
  Shapes,
  Type,
  type LucideIcon,
} from "lucide-react";

import type { ToolId } from "../../engine";

/**
 * The studio's tools with their shortcut keys (spec §6.2), in rail order. `label` carries the
 * shortcut (accessible name and tooltip); `short` is what the rail and the panel show.
 */
export const STUDIO_TOOLS: readonly {
  id: ToolId;
  label: string;
  short: string;
  icon: LucideIcon;
}[] = [
  { id: "select", label: "Chọn (V)", short: "Chọn", icon: MousePointer2 },
  { id: "sample", label: "Mẫu (M)", short: "Mẫu", icon: LayoutTemplate },
  { id: "image", label: "Ảnh/Logo (U)", short: "Ảnh", icon: ImagePlus },
  { id: "text", label: "Chữ (T)", short: "Chữ", icon: Type },
  { id: "shape", label: "Hình (H)", short: "Hình", icon: Shapes },
  { id: "brush", label: "Vẽ (B)", short: "Vẽ", icon: Brush },
  { id: "eraser", label: "Tẩy (E)", short: "Tẩy", icon: Eraser },
  { id: "background", label: "Nền (G)", short: "Nền", icon: PaintBucket },
];

const OPTIONS_ONLY: readonly ToolId[] = ["sample", "background"];

/**
 * A tool that is nothing but its options: the pointer does under it what it does under Chọn, and is Chọn's again
 * with them gone.
 */
export const isOptionsOnly = (tool: ToolId) => OPTIONS_ONLY.includes(tool);
