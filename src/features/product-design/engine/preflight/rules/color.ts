import type { Background, DesignElement, Hex } from "../../document/schema";
import { isDarkStock, type CustomizationTemplate } from "../../template/schema";
import type { PreflightIssue, SurfaceScope } from "../types";

// WHITE_ON_KRAFT: docs 12 §3, no numbered BR. The print colour In màu / Chỉ in đen (COLOR_NOT_ALLOWED,
// IMAGE_NOT_BLACK) is gone: the colour limit comes from the chosen print option (FE-02 §5, BE feat/design-print-methods).
// The notice itself is sourced from `.claude/rules/mode-b-storefront.md` (Module 12).

/** WCAG relative luminance above which a colour counts as white on kraft paper. */
const NEAR_WHITE_LUMINANCE = 0.92;

/**
 * The note for white on a dark stock (docs 12 §3), naming the stock when the template says which. Which stocks are dark
 * is data: the template's `stock.tone` (the BE's print materials, product owner 2026-12-20), never a list of codes.
 */
const whiteOnDark = (template: CustomizationTemplate) =>
  `${template.stock?.name ?? "Chất liệu này"} khó lên màu trắng hoặc rất nhạt.`;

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
    case "shape":
      return el.base ? [...el.colors, el.base.color] : [...el.colors];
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

/** `WHITE_ON_KRAFT` (note) for white text or strokes on a dark stock (the rule keeps its name). */
export function elementColorIssues(scope: SurfaceScope, el: DesignElement): PreflightIssue[] {
  const { template } = scope.input;
  const issues: PreflightIssue[] = [];
  if (isDarkStock(template) && elementColors(el).some(isNearWhite)) {
    issues.push({
      ruleId: "WHITE_ON_KRAFT",
      level: "note",
      message: whiteOnDark(template),
      surfaceCode: scope.code,
      elementId: el.id,
    });
  }
  return issues;
}

/** Surface-wide colour rule: `WHITE_ON_KRAFT` for the background. */
export function surfaceColorIssues(scope: SurfaceScope): PreflightIssue[] {
  const { template } = scope.input;
  const { background } = scope.content;
  const issues: PreflightIssue[] = [];

  if (isDarkStock(template) && backgroundColors(background).some(isNearWhite)) {
    issues.push({
      ruleId: "WHITE_ON_KRAFT",
      level: "note",
      message: whiteOnDark(template),
      surfaceCode: scope.code,
    });
  }
  return issues;
}
