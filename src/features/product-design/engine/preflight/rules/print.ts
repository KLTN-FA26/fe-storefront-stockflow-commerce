import {
  countColours,
  hasContinuousImage,
  MOST_COLOURS,
  normalizeInks,
  type ColourRules,
} from "../../document/inks";
import type { PointMm } from "../../geometry/types";
import {
  inFrame,
  onSeam,
  printFrames,
  type FrameRules,
  type PrintFrames,
} from "../../surfaces/print-frames";
import type { PrintSurface } from "../../surfaces/types";
import { isWhiteStock, type PrintAreaCode } from "../../template/schema";
import type { PreflightInput, PreflightIssue, SurfaceScope } from "../types";

// FE-02 §A1, §A4, §A8 (SF-2, SF-3): a design is submitted with a print method the template still offers, and within
// its colour limit (BE `PrintColours`: past it a BLOCK method refuses, a REVIEW one lets the coordinator judge, past 12
// both refuse). Document-level issues: they carry neither surface nor element. Without the template's print options
// (`variant.printOptions` absent: a caller that does not know them) nothing is checked here.

/** One print option as the checks need it. */
export type PreflightPrintOption = ColourRules &
  FrameRules & {
    methodCode: string;
    printLayout: string;
    overLimitPolicy: string;
  };

export function printIssues({ document, template, variant }: PreflightInput): PreflightIssue[] {
  const options = variant.printOptions;
  if (options === undefined) return [];
  if (options.length === 0) {
    return [
      {
        ruleId: "NO_PRINT_OPTION",
        level: "fail",
        message: "Quy cách này chưa có cách in nên chưa gửi duyệt được. Nhắn Sale để được tư vấn.",
      },
    ];
  }
  const saved = normalizeInks(document);
  const print = saved.print;
  if (!print) {
    return [
      {
        ruleId: "PRINT_CHOICE_MISSING",
        level: "fail",
        message: "Chọn cách in trước khi gửi duyệt.",
      },
    ];
  }
  const option = options.find(
    (candidate) =>
      candidate.methodCode === print.methodCode && candidate.printLayout === print.layout,
  );
  if (!option) {
    return [
      {
        ruleId: "PRINT_CHOICE_UNAVAILABLE",
        level: "fail",
        message: "Cách in đã chọn không còn dùng cho quy cách này. Hãy chọn cách in khác.",
      },
    ];
  }
  const { colours, limit } = countColours(
    print,
    option,
    isWhiteStock(template),
    hasContinuousImage(saved),
  );
  if (colours <= limit) return [];
  const review = option.overLimitPolicy === "REVIEW" && colours <= MOST_COLOURS;
  return [
    {
      ruleId: "COLOR_COUNT_EXCEEDED",
      level: review ? "note" : "fail",
      message: review
        ? `Thiết kế dùng ${colours} màu, quá mức ${limit} màu của cách in: Điều phối sẽ xem lại.`
        : `Thiết kế dùng ${colours} màu, cách in cho tối đa ${limit} màu. Bớt màu hoặc đổi cách in.`,
    },
  ];
}

/**
 * SF-7 (BE `PrintFrames`): the frames of the document's print choice on this surface, or null on a v1 document or when
 * the template no longer offers the choice (the area's edge then decides, as before print methods).
 */
export function documentFrames(scope: SurfaceScope): PrintFrames | null {
  const { input, surface } = scope;
  const print = input.document.print;
  const option = print
    ? input.variant.printOptions?.find(
        (candidate) =>
          candidate.methodCode === print.methodCode && candidate.printLayout === print.layout,
      )
    : undefined;
  if (!option) return null;
  return printFrames(option, surface, input.template.model.kind === "parametric-cup");
}

/** The cup layouts printed in frames, which take no background (BE `LayoutPreflight.FRAMED_LAYOUTS`). */
const FRAMED_LAYOUTS: ReadonlySet<string> = new Set(["ONE_SIDE", "TWO_SIDES"]);

/** Whether a design of `template` printed in `layout` may have a background: not a cup printed in frames. */
export const takesBackground = (
  template: { model: { kind: string } },
  layout: string | undefined,
) =>
  !(template.model.kind === "parametric-cup" && layout !== undefined && FRAMED_LAYOUTS.has(layout));

export const SURFACE_NOT_IN_LAYOUT_MESSAGE = "Mặt này không được in với kiểu vùng in đã chọn.";
export const BACKGROUND_IN_FRAMES_MESSAGE =
  "In một mặt / hai mặt chỉ in trong khung, không dùng nền phủ thân ly. Bỏ nền hoặc đổi sang in quấn quanh thân.";

/**
 * Surface-level rules of the print layout, as the BE `LayoutPreflight` puts them beside the element rules:
 * `SURFACE_NOT_IN_LAYOUT` - a face the layout leaves out (a bag's back on one side) carries something; and
 * `BACKGROUND_IN_FRAMES` (owner decision 2026-12-21) - a cup printed in frames (one or two sides) has a background: the
 * print file is the whole band, so the background would run round the cup while the method prints only the frames.
 * Without a print choice (`frames` null) neither applies.
 */
export function layoutIssues(scope: SurfaceScope, frames: PrintFrames | null): PreflightIssue[] {
  if (!frames) return [];
  const { input, code, content, elements } = scope;
  const background = content.background.kind !== "none";
  if (!frames.printed) {
    return background || elements.length > 0
      ? [
          {
            ruleId: "SURFACE_NOT_IN_LAYOUT",
            level: "fail",
            message: SURFACE_NOT_IN_LAYOUT_MESSAGE,
            surfaceCode: code,
          },
        ]
      : [];
  }
  return background && !takesBackground(input.template, input.document.print?.layout)
    ? [
        {
          ruleId: "BACKGROUND_IN_FRAMES",
          level: "fail",
          message: BACKGROUND_IN_FRAMES_MESSAGE,
          surfaceCode: code,
        },
      ]
    : [];
}

/**
 * BE `LayoutPreflight.frameIssues` on an element's points (flat mm): under a print method the frames replace the area's
 * edge - a point past every frame by more than the bleed is cut off (a frame is the whole area on a cup all round), a
 * GAP or GLUE seam refuses what lies on it and an OVERLAP one only notes it.
 */
export function frameIssues(
  frames: PrintFrames,
  surface: PrintSurface,
  points: readonly PointMm[],
  at: { surfaceCode: PrintAreaCode; elementId: string },
): PreflightIssue[] {
  const uv = points.map((p) => surface.fromFlat(p.x, p.y));
  if (!inFrame(frames, uv)) {
    return [
      {
        ruleId: "OUTSIDE_PRINT_AREA",
        level: "fail",
        message: frames.framed
          ? "Phần tử vượt quá khung in và lề tràn của cách in đã chọn, phần đó sẽ bị cắt mất."
          : "Phần tử vượt quá vùng in và lề tràn, phần đó sẽ bị cắt mất.",
        ...at,
      },
    ];
  }
  if (onSeam(frames, uv)) {
    const overlap = frames.seam?.mode === "OVERLAP";
    return [
      {
        ruleId: "ON_SEAM",
        level: overlap ? "note" : "fail",
        message: overlap
          ? "Phần tử nằm trên mép chồng của ly, có thể bị che một phần."
          : "Phần tử nằm trên khe nối của ly, phần đó không được in.",
        ...at,
      },
    ];
  }
  return [];
}
