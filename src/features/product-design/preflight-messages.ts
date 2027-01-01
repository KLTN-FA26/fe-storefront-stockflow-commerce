import type { PreflightIssueDto } from "./design-dtos";
import { BACKGROUND_IN_FRAMES_MESSAGE, SURFACE_NOT_IN_LAYOUT_MESSAGE } from "./engine";

// The BE's preflight rules as the customer reads them: one plain Vietnamese sentence per rule, the
// studio's own where it has one. The BE's `message` is English and never shown.

/**
 * Every `rule` the BE's preflight answers (origin/develop d47ed4ae): `LayoutPreflight.check` (the
 * layout), `DesignSubmissionService.plan` (the variant, the carton spec, the print and spec files)
 * and `printFileIssues`. The contract (`design-studio-fe-contract.md` §8) calls the list complete
 * and says a new or renamed rule is announced first; a rule outside it still gets a generic
 * sentence, and the studio sends the customer to Sale for it.
 */
export const BE_PREFLIGHT_RULES = [
  "EMPTY_DESIGN",
  "ELEMENT_INVALID",
  "OUTSIDE_PRINT_AREA",
  "CROSSES_SAFE_AREA",
  "DPI_BELOW_MIN",
  "ASSET_INVALID",
  "FONT_NOT_ALLOWED",
  "VARIANT_UNAVAILABLE",
  "CARTON_SPEC_MISSING",
  "PRINT_FILE_INVALID",
  // FE-02 §A5, §A8 (BE feat/design-print-methods: `LayoutPreflight`, `PrintColours`, the print file checks)
  "ON_SEAM",
  "TOO_THIN",
  "TEXT_TOO_SMALL",
  "TONE_NOT_ALLOWED",
  "TRANSPARENCY_NOT_ALLOWED",
  "SURFACE_NOT_IN_LAYOUT",
  "BACKGROUND_IN_FRAMES",
  "COLOR_COUNT_EXCEEDED",
  "COLOR_COUNT_UNCERTAIN",
  "IMAGES_NOT_ANALYSED",
  "INK_NOT_ALLOWED",
  "SPECIAL_INK",
  "WHITE_NOT_AVAILABLE",
  "WHITE_AREAS_BARE",
  "UNDERBASE_NOT_AVAILABLE",
  "PRINT_METHOD_REQUIRED",
  "PRINT_METHOD_UNAVAILABLE",
  "PRINT_FILE_PAGE_SIZE",
  "PRINT_FILE_BLEED",
  "PRINT_FILE_FONT_NOT_EMBEDDED",
  "PRINT_FILE_ENCRYPTED",
] as const;
export type BePreflightRule = (typeof BE_PREFLIGHT_RULES)[number];

type Sentence = string | ((values: Record<string, unknown>) => string);

/** A number of `values` as Vietnamese writes it ("5,5"), or null when it is not one. */
const num = (values: Record<string, unknown>, key: string) =>
  typeof values[key] === "number" ? (values[key] as number).toLocaleString("vi-VN") : null;
const text = (values: Record<string, unknown>, key: string) =>
  typeof values[key] === "string" ? (values[key] as string) : null;
/** "Mực #1B3A6B", or "Mực này" when the BE named no colour. */
const inkOf = (values: Record<string, unknown>) => {
  const hex = text(values, "hex");
  return hex ? `Mực ${hex}` : "Mực này";
};

/** One sentence for each rule of `BE_PREFLIGHT_RULES`, and for no other: the type keeps them equal. */
const MESSAGE_BY_RULE: Readonly<Record<BePreflightRule, Sentence>> = {
  EMPTY_DESIGN: "Thiết kế chưa có nội dung.",
  OUTSIDE_PRINT_AREA: "Phần tử nằm ngoài vùng in và sẽ bị cắt mất.",
  CROSSES_SAFE_AREA: "Phần tử vượt vùng an toàn, có thể bị xén khi cắt.",
  DPI_BELOW_MIN: (values) =>
    typeof values.dpi === "number" && typeof values.minDpi === "number"
      ? `Ảnh chỉ đạt ${values.dpi} DPI, thấp hơn mức tối thiểu ${values.minDpi} DPI.`
      : "Ảnh có độ phân giải thấp hơn mức tối thiểu của quy cách này.",
  ASSET_INVALID: "Ảnh không hợp lệ hoặc không tải được.",
  FONT_NOT_ALLOWED: "Phông chữ này không được phép in.",
  ELEMENT_INVALID: "Có phần tử trong thiết kế không đọc được. Hãy xóa phần tử đó và thêm lại.",
  VARIANT_UNAVAILABLE: "Quy cách này hiện không còn nhận thiết kế.",
  CARTON_SPEC_MISSING: "Sản phẩm này chưa có quy cách đóng thùng nên chưa gửi duyệt được.",
  PRINT_FILE_INVALID:
    "File in chưa đúng định dạng hoặc khổ giấy của quy cách (cần PDF, đúng kích thước vùng in kể cả phần tràn lề). Hãy thử gửi lại.",
  // A plastic cup is in one piece: what its print leaves is a gap; a paper cup's edges are glued.
  ON_SEAM: (v) => {
    const mode = text(v, "seamMode");
    const place =
      mode === "GAP"
        ? "khoảng hở ở mặt sau ly"
        : mode === "GLUE"
          ? "mối dán của ly"
          : "khoảng hở hoặc mối dán của ly";
    return `Phần tử nằm trên ${place}, phần đó không được in.`;
  },
  TOO_THIN: (v) =>
    num(v, "sizeMm") && num(v, "minMm")
      ? `Nét ${num(v, "sizeMm")} mm mảnh hơn mức tối thiểu ${num(v, "minMm")} mm của cách in.`
      : "Nét quá mảnh so với cách in.",
  TEXT_TOO_SMALL: (v) =>
    num(v, "sizePt") && num(v, "minPt")
      ? `Chữ ${num(v, "sizePt")} pt nhỏ hơn mức tối thiểu ${num(v, "minPt")} pt của cách in.`
      : "Chữ quá nhỏ so với cách in.",
  TONE_NOT_ALLOWED:
    "Ảnh này là ảnh chụp hoặc có chuyển màu, cách in này chỉ in màu đặc. Hãy dùng ảnh màu đặc (logo, hình phẳng) hoặc đổi cách in.",
  TRANSPARENCY_NOT_ALLOWED: "Cách in màu đặc không in được phần trong suốt hay mờ dần.",
  SURFACE_NOT_IN_LAYOUT: SURFACE_NOT_IN_LAYOUT_MESSAGE,
  BACKGROUND_IN_FRAMES: BACKGROUND_IN_FRAMES_MESSAGE,
  COLOR_COUNT_EXCEEDED: (v) =>
    num(v, "counted") && num(v, "limit")
      ? `Thiết kế dùng ${num(v, "counted")} màu, cách in cho tối đa ${num(v, "limit")} màu. Hãy dùng ảnh ít màu hơn, bớt màu khác hoặc đổi cách in.`
      : "Thiết kế dùng nhiều màu hơn cách in cho phép. Hãy dùng ảnh ít màu hơn, bớt màu khác hoặc đổi cách in.",
  COLOR_COUNT_UNCERTAIN: "Chưa đếm chắc số màu của ảnh; Điều phối sản xuất sẽ kiểm tra.",
  IMAGES_NOT_ANALYSED: "Chưa đọc được ảnh để đếm màu; Điều phối sản xuất sẽ kiểm tra.",
  INK_NOT_ALLOWED: (v) =>
    text(v, "reason") === "SPECIAL"
      ? `${inkOf(v)} là mực đặc biệt, cách in này không in được.`
      : `${inkOf(v)} là mực pha, cách in này chỉ in 4 màu CMYK.`,
  SPECIAL_INK: (v) => `${inkOf(v)} là mực đặc biệt: Điều phối sản xuất sẽ kiểm tra.`,
  WHITE_NOT_AVAILABLE:
    "Cách in này không in được mực trắng trên chất liệu này. Bỏ màu trắng hoặc đổi cách in.",
  // Only what the coordinator looks at (REVIEW), never a refusal: docs 12 BR-05, settled 2026-12-25.
  WHITE_AREAS_BARE: (v) =>
    v.allWhite === true
      ? "Ảnh chỉ có màu trắng. Cách in này không có mực trắng nên ảnh sẽ không hiện trên thành phẩm."
      : "Ảnh có vùng trắng. Cách in này không có mực trắng nên vùng đó sẽ lộ màu của chất liệu.",
  UNDERBASE_NOT_AVAILABLE: "Cách in này không lót trắng: hãy tắt lót trắng.",
  PRINT_METHOD_REQUIRED: "Chọn cách in trước khi gửi duyệt.",
  PRINT_METHOD_UNAVAILABLE:
    "Cách in đã chọn không còn dùng cho quy cách này. Hãy chọn cách in khác.",
  PRINT_FILE_PAGE_SIZE:
    "Trang file in không đúng kích thước vùng in. Hãy xuất lại file rồi gửi lại.",
  PRINT_FILE_BLEED: (v) =>
    num(v, "bleedMm")
      ? `File in thiếu phần tràn lề ${num(v, "bleedMm")} mm. Hãy xuất lại file rồi gửi lại.`
      : "File in thiếu phần tràn lề. Hãy xuất lại file rồi gửi lại.",
  PRINT_FILE_FONT_NOT_EMBEDDED:
    "File in có phông chữ chưa được nhúng. Hãy xuất lại file rồi gửi lại.",
  PRINT_FILE_ENCRYPTED: "File in bị khóa mật khẩu. Hãy xuất lại file rồi gửi lại.",
};

/** Whether the table words the rule; a reviewer's "Khác" (`OTHER`) is not one of them. */
export const isBeRule = (rule: string): rule is BePreflightRule =>
  (BE_PREFLIGHT_RULES as readonly string[]).includes(rule);

/** The rules the table words, for a test to hold against the BE's list. */
export const wordedPreflightRules = () => Object.keys(MESSAGE_BY_RULE);

/**
 * A rule this build has no sentence for (SF-UX-12): no raw code in the sentence, which the customer
 * cannot act on; the studio offers "Chat tư vấn" under it instead (`needsSale`).
 */
export const UNKNOWN_RULE_SENTENCE = "Thiết kế chưa đạt một kiểm tra tự động.";

/** The sentence for one finding of the BE; a rule not listed gets a generic sentence. */
export function describePreflightRule(issue: Pick<PreflightIssueDto, "rule" | "values">): string {
  const known = isBeRule(issue.rule) ? MESSAGE_BY_RULE[issue.rule] : undefined;
  if (typeof known === "function") return known(issue.values ?? {});
  return known ?? UNKNOWN_RULE_SENTENCE;
}

/** The studio's own rule id for a BE rule (F-3): only the carton spec is named differently. */
export const engineRuleOf = (rule: string) =>
  rule === "CARTON_SPEC_MISSING" ? "NO_CARTON_SPEC" : rule;

/** The BE's rule for an engine rule id, the other way round: what a recorded browser refusal names. */
export const beRuleOf = (ruleId: string) =>
  ruleId === "NO_CARTON_SPEC" ? "CARTON_SPEC_MISSING" : ruleId;

/** Whether the BE's list words the rule (its own name, or the studio's for the carton spec). */
export const isWordedBeRule = (rule: string) => isBeRule(beRuleOf(rule));

/** The sentence for a recorded failure whose rules cannot be read: no code, no id. */
const GENERIC_RECORDED = "Bản thiết kế chưa đạt kiểm tra tự động.";

/**
 * The studio's own fail rules that the BE cannot check, so never answers, but records when the
 * browser reports them (`POST …/preflight-failures`, `DesignSubmissionService.recordReportedFailure`
 * keeps any rule): worded as the studio's preflight words them (`engine/preflight/rules/area.ts`).
 * The studio's other rules are notes, never reported.
 */
const STUDIO_RECORDED_RULES: Readonly<Record<string, string>> = {};

/** A rule code as the BE writes it: capital letters, digits and underscores. */
const RULE_CODE = /^[A-Z][A-Z0-9_]*$/;

/**
 * The customer's words for the note of a `PREFLIGHT_FAILED` event. The BE writes it as
 * `rule[ surface][/elementId]` joined by `; ` (the mock joins with `, `): each rule it knows is
 * worded like a finding of the same rule (without its numbers, which the note lacks), the studio's
 * own reported rules (`ON_SEAM`) as the studio words them; the surface
 * and the element id are dropped, and so is a rule this table lacks. Content with no known rule
 * reads as one generic line, so a code or an id is never shown. Null for an empty note.
 */
export function describeRecordedFailure(note: string): string | null {
  const parts = note
    .split(/[;,]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return null;
  const sentences = new Set<string>();
  for (const part of parts) {
    const rule = part.split(/\s+/)[0] ?? "";
    if (!RULE_CODE.test(rule)) continue;
    if (isBeRule(rule)) sentences.add(describePreflightRule({ rule, values: {} }));
    else if (Object.hasOwn(STUDIO_RECORDED_RULES, rule))
      sentences.add(STUDIO_RECORDED_RULES[rule]!);
  }
  return sentences.size > 0 ? [...sentences].join("\n") : GENERIC_RECORDED;
}
