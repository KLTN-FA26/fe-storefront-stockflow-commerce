import type { Background, DesignElement, Hex } from "../../document/schema";
import { BLACK_INK, type CustomizationTemplate } from "../../template/schema";
import type { PreflightIssue, SurfaceScope } from "../types";

// WHITE_ON_KRAFT: docs 12 §3, no numbered BR. COLOR_NOT_ALLOWED / IMAGE_NOT_BLACK: docs 01 §4.10, 12 §4.3, BR-05
// (print colour In màu / Chỉ in đen, 2026-12-02 - in place of the colour count and the colour mode notes).
// The notice itself is sourced from `.claude/rules/mode-b-storefront.md` (Module 12).

/** WCAG relative luminance above which a colour counts as white on kraft paper. */
const NEAR_WHITE_LUMINANCE = 0.92;

/** Kraft stock cannot print white (docs 12 §3), so colour pickers warn about it too. */
export function isKraft(template: CustomizationTemplate): boolean {
  const { model } = template;
  return model.kind !== "gltf" && (model.material === "kraft" || model.material === "kraft-brown");
}

/** The sRGB channel of `#RRGGBB` at `from`, linearised (WCAG 2.x). */
function linearChannel(hex: Hex, from: number): number {
  const c = Number.parseInt(hex.slice(from, from + 2), 16) / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: Hex): number {
  return (
    0.2126 * linearChannel(hex, 1) + 0.7152 * linearChannel(hex, 3) + 0.0722 * linearChannel(hex, 5)
  );
}

export const isNearWhite = (hex: Hex) => relativeLuminance(hex) > NEAR_WHITE_LUMINANCE;

/** Solid colours an element prints: text fill and outline, draw strokes (erasing prints nothing). */
function elementColors(el: DesignElement): Hex[] {
  switch (el.type) {
    case "text":
      return el.outline ? [el.color, el.outline.color] : [el.color];
    case "drawing":
      return el.strokes.filter((s) => s.mode === "draw").map((s) => s.color);
    case "image":
      return [];
  }
}

function backgroundColors(background: Background): Hex[] {
  switch (background.kind) {
    case "none":
      return [];
    case "color":
      return [background.color];
    case "pattern":
      return [...background.colors];
  }
}

const blackOnly = (template: CustomizationTemplate) => template.printColor === "BLACK_ONLY";
const isBlack = (hex: Hex) => hex.toUpperCase() === BLACK_INK;

/**
 * The colours one element sets, against its stock and its template:
 *  - `WHITE_ON_KRAFT` (note) for white text or strokes on kraft;
 *  - `COLOR_NOT_ALLOWED` (fail) on a black-only template for text, an outline or a stroke that is not black — the
 *    server refuses it too (BE `LayoutPreflight`, kltn-docs 12 BR-05, 2026-12-02);
 *  - `IMAGE_NOT_BLACK` (note, never blocks) on a black-only template for an image with tones other than black and
 *    white: it is not recoloured, the Production Coordinator judges it at review (kltn-docs 12 §4.4).
 */
export function elementColorIssues(scope: SurfaceScope, el: DesignElement): PreflightIssue[] {
  const { template, assets } = scope.input;
  const issues: PreflightIssue[] = [];
  if (isKraft(template) && elementColors(el).some(isNearWhite)) {
    issues.push({
      ruleId: "WHITE_ON_KRAFT",
      level: "note",
      message: "Giấy kraft không in được màu trắng.",
      surfaceCode: scope.code,
      elementId: el.id,
    });
  }
  if (!blackOnly(template)) return issues;
  if (!elementColors(el).every(isBlack)) {
    issues.push({
      ruleId: "COLOR_NOT_ALLOWED",
      level: "fail",
      message: "Ly này chỉ in màu đen: đổi màu chữ, viền chữ, nét vẽ sang màu đen.",
      surfaceCode: scope.code,
      elementId: el.id,
    });
  }
  if (el.type === "image" && assets[el.assetId]?.inkTones !== "black-white") {
    issues.push({
      ruleId: "IMAGE_NOT_BLACK",
      level: "note",
      message:
        "Ly này chỉ in màu đen: ảnh có màu khác đen, trắng. Điều phối sản xuất sẽ kiểm ảnh có in được bằng một màu đen không.",
      surfaceCode: scope.code,
      elementId: el.id,
    });
  }
  return issues;
}

/**
 * Surface-wide colour rules: `WHITE_ON_KRAFT` for the background, and on a black-only template `COLOR_NOT_ALLOWED`
 * for a background that is not black - any pattern included, as it has two colours (kltn-docs 12 BR-05, 2026-12-02).
 */
export function surfaceColorIssues(scope: SurfaceScope): PreflightIssue[] {
  const { template } = scope.input;
  const { background } = scope.content;
  const issues: PreflightIssue[] = [];

  if (isKraft(template) && backgroundColors(background).some(isNearWhite)) {
    issues.push({
      ruleId: "WHITE_ON_KRAFT",
      level: "note",
      message: "Giấy kraft không in được màu trắng.",
      surfaceCode: scope.code,
    });
  }
  const blackBackground =
    background.kind === "none" || (background.kind === "color" && isBlack(background.color));
  if (blackOnly(template) && !blackBackground) {
    issues.push({
      ruleId: "COLOR_NOT_ALLOWED",
      level: "fail",
      message: "Ly này chỉ in màu đen: nền chỉ được là màu đen hoặc để trống, không dùng hoa văn.",
      surfaceCode: scope.code,
    });
  }
  return issues;
}
