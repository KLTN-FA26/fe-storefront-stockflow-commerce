import { isWhiteInk } from "../../document/inks";
import type { DesignDocument, DesignElement, ImageElement } from "../../document/schema";
import { isWhiteStock } from "../../template/schema";
import type { PreflightIssue, SurfaceScope } from "../types";
import { optionOf } from "./print-option";

// docs 12 BR-05 (settled 2026-12-24): what the colours the system read in the images mean under the chosen print method.

/** Images named in the colour count's message; more only make it unreadable. */
const IMAGES_NAMED = 2;

/** Hidden ones too: their inks stay in the list, so they count, and the customer must learn which to delete. */
const imagesOf = (document: DesignDocument) =>
  Object.values(document.surfaces)
    .flatMap((surface) => surface?.elements ?? [])
    .filter((el): el is ImageElement => el.type === "image");

const called = ({ name, hidden }: ImageElement) => `Ảnh “${name}”${hidden ? " (đang ẩn)" : ""}`;

/** "Ảnh “logo.png” có 3 màu (#…)": the images with the most colours, or "" when no image brings one. */
export function coloursOfImages(document: DesignDocument): string {
  return imagesOf(document)
    .flatMap((image) => (image.inks?.length ? [{ name: called(image), inks: image.inks }] : []))
    .toSorted((a, b) => b.inks.length - a.inks.length)
    .slice(0, IMAGES_NAMED)
    .map(({ name, inks }) => `${name} có ${inks.length} màu (${inks.join(", ")}).`)
    .join(" ");
}

/** BE `PrintColours` `WHITE_NOT_AVAILABLE`: a white ink under a method without one, on a stock that is not white. */
export function whiteIssues(document: DesignDocument): PreflightIssue[] {
  const whites = (document.print?.inks ?? []).filter(isWhiteInk).map((ink) => ink.hex);
  if (whites.length === 0) return [];
  const image = imagesOf(document).find((el) => el.inks?.some((hex) => whites.includes(hex)));
  return [
    {
      ruleId: "WHITE_NOT_AVAILABLE",
      level: "fail",
      message: image
        ? `${called(image)} có màu trắng, cách in này không in được mực trắng trên chất liệu này. Hãy dùng ảnh không có màu trắng (nền trong suốt) hoặc đổi cách in.`
        : "Cách in này không in được mực trắng trên chất liệu này. Bỏ màu trắng hoặc đổi cách in.",
    },
  ];
}

/**
 * What the reading of an image means under the chosen method: `TONE_NOT_ALLOWED` (BE `LayoutPreflight.toneIssue`) - a
 * photo or a gradient under a method of solid inks, refused, or left to the coordinator by a REVIEW method; and
 * `WHITE_BACKGROUND` - a white ground of its own prints as a white box where the stock is not white.
 */
export function imageIssues(scope: SurfaceScope, el: DesignElement): PreflightIssue[] {
  const { document, template, variant, assets } = scope.input;
  if (el.type !== "image" || !document.print) return [];
  const option = optionOf(variant.printOptions, document.print);
  if (!option) return [];
  const at = { surfaceCode: scope.code, elementId: el.id };
  if (el.tone === "continuous" && option.toneMode !== "PHOTO") {
    const review = option.overLimitPolicy === "REVIEW";
    return [
      {
        ruleId: "TONE_NOT_ALLOWED",
        level: review ? "note" : "fail",
        message: `${called(el)} là ảnh chụp hoặc có chuyển màu, cách in này chỉ in màu đặc. ${
          review
            ? "Điều phối sẽ xem lại."
            : "Hãy dùng ảnh màu đặc (logo, hình phẳng) hoặc đổi cách in."
        }`,
        ...at,
      },
    ];
  }
  // Without white ink the white itself is refused already (`WHITE_NOT_AVAILABLE`).
  if (!assets[el.assetId]?.whiteBackground || isWhiteStock(template) || !option.whiteInk) return [];
  return [
    {
      ruleId: "WHITE_BACKGROUND",
      level: "note",
      message: `Ảnh có nền trắng. Trên ${template.stock?.name ?? "chất liệu này"}, phần nền này sẽ được in thành ô trắng. Hãy dùng ảnh nền trong suốt nếu bạn không muốn.`,
      ...at,
    },
  ];
}
