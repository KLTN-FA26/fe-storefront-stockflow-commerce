import { describe, expect, it } from "vitest";

import type { DesignDocument, DesignElement } from "../document/schema";
import { runPreflight } from "../preflight/run";
import type { PreflightInput } from "../preflight/types";
import { VARIANT_OK } from "../preflight/rules/variant";
import type { PreflightPrintOption } from "../preflight/rules/print-option";
import { createSurfaces } from "../surfaces";
import { bagM, imageEl, sizer, textEl } from "./fixtures";

// FE-02 §A1, §A4 (SF-2, SF-3): the print-choice and colour-count checks.

const OPTION: PreflightPrintOption = {
  methodCode: "SCREEN",
  printLayout: "ONE_SIDE",
  inkMode: "SPOT",
  maxColours: 2,
  whiteInk: true,
  whiteCounts: true,
  whiteUnderbase: true,
  overLimitPolicy: "BLOCK",
  toneMode: "SOLID",
};

const doc = (elements: DesignElement[], print?: DesignDocument["print"]): DesignDocument => ({
  schemaVersion: print ? 2 : 1,
  templateCode: bagM.code,
  sku: bagM.sku,
  ...(print ? { print } : {}),
  surfaces: { FRONT: { background: { kind: "none" }, elements } },
});
const SCREEN = { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks: [] };

const run = (
  document: DesignDocument,
  printOptions?: readonly PreflightPrintOption[],
  { template = bagM, assets = {} }: Partial<Pick<PreflightInput, "template" | "assets">> = {},
) => {
  const input: PreflightInput = {
    document,
    template,
    surfaces: createSurfaces(bagM),
    sizer,
    assets,
    fontStatus: { "be-vietnam-pro": "ready" },
    variant: { ...VARIANT_OK, ...(printOptions ? { printOptions } : {}) },
  };
  return runPreflight(input);
};
const ids = (report: ReturnType<typeof run>) => report.issues.map((issue) => issue.ruleId);

describe("print checks", () => {
  it("checks nothing when the caller does not know the template's options", () => {
    expect(ids(run(doc([textEl("t")])))).not.toContain("PRINT_CHOICE_MISSING");
  });

  it("a template with no print option cannot be submitted: Chưa có cách in", () => {
    const report = run(doc([textEl("t")], SCREEN), []);
    expect(report.result).toBe("Fail");
    expect(ids(report)).toContain("NO_PRINT_OPTION");
  });

  it("a v1 document asks for a print choice first", () => {
    const report = run(doc([textEl("t")]), [OPTION]);
    expect(report.issues).toContainEqual(
      expect.objectContaining({
        ruleId: "PRINT_CHOICE_MISSING",
        level: "fail",
        message: "Chọn cách in trước khi gửi duyệt.",
      }),
    );
  });

  it("a choice the template no longer offers fails", () => {
    expect(ids(run(doc([textEl("t")], { ...SCREEN, layout: "FULL_WRAP" }), [OPTION]))).toContain(
      "PRINT_CHOICE_UNAVAILABLE",
    );
  });

  it("counts the ink list (used colours included): past the limit a BLOCK method fails, a REVIEW one notes", () => {
    const three = doc(
      [
        textEl("a", { color: "#111111" }),
        textEl("b", { color: "#222222" }),
        textEl("c", { color: "#333333" }),
      ],
      SCREEN,
    );
    const blocked = run(three, [OPTION]);
    expect(blocked.result).toBe("Fail");
    expect(blocked.issues).toContainEqual(
      expect.objectContaining({ ruleId: "COLOR_COUNT_EXCEEDED", level: "fail" }),
    );
    const reviewed = run(three, [{ ...OPTION, overLimitPolicy: "REVIEW" }]);
    expect(reviewed.issues).toContainEqual(
      expect.objectContaining({ ruleId: "COLOR_COUNT_EXCEEDED", level: "note" }),
    );
    expect(ids(run(doc([textEl("a", { color: "#111111" })], SCREEN), [OPTION]))).not.toContain(
      "COLOR_COUNT_EXCEEDED",
    );
  });
});

describe("the colours read in the images (docs 12 BR-05, settled 2026-12-24)", () => {
  const logo = (inks: `#${string}`[], extra = {}) =>
    imageEl("logo", { name: "logo.png", tone: "flat", inks, ...extra });
  const withInks = (inks: `#${string}`[]) => ({ ...SCREEN, inks: inks.map((hex) => ({ hex })) });
  const paper = {
    ...bagM,
    stock: { code: "paper-white", name: "Giấy trắng", tone: "WHITE" as const },
  };
  const find = (report: ReturnType<typeof run>, ruleId: string) =>
    report.issues.filter((issue) => issue.ruleId === ruleId);

  it("over the limit, the message names the image, its colours and what to do", () => {
    const inks = ["#D82C35", "#1B2A6B", "#1F8A4C"] as const;
    const [issue] = find(
      run(doc([logo([...inks])], withInks([...inks])), [OPTION]),
      "COLOR_COUNT_EXCEEDED",
    );
    expect(issue).toEqual({
      ruleId: "COLOR_COUNT_EXCEEDED",
      level: "fail",
      message:
        "Thiết kế dùng 3 màu, vượt 1 màu so với mức 2 màu của cách in. " +
        "Ảnh “logo.png” có 3 màu (#D82C35, #1B2A6B, #1F8A4C). " +
        "Hãy dùng ảnh ít màu hơn, bớt màu khác hoặc đổi cách in.",
    });
  });

  it("with three images, the two with the most colours are named; a hidden one counts, so it is named as hidden", () => {
    const all = ["#D82C35", "#1B2A6B", "#1F8A4C"] as `#${string}`[];
    const report = run(
      doc(
        [
          logo(all.slice(0, 1), { id: "a", name: "a.png" }),
          logo(all, { id: "b", name: "b.png" }),
          logo(all.slice(0, 2), { id: "c", name: "c.png" }),
        ],
        withInks(all),
      ),
      [OPTION],
    );
    const [{ message = "" } = {}] = find(report, "COLOR_COUNT_EXCEEDED");
    expect(message.indexOf("b.png")).toBeGreaterThan(0);
    expect(message.indexOf("c.png")).toBeGreaterThan(message.indexOf("b.png"));
    expect(message).not.toMatch(/a\.png/);

    // What still blocks a customer who hid the logo instead of deleting it.
    const hidden = run(doc([logo(all, { hidden: true })], withInks(all)), [OPTION]);
    expect(find(hidden, "COLOR_COUNT_EXCEEDED")[0]?.message).toContain(
      "Ảnh “logo.png” (đang ẩn) có 3 màu",
    );
  });

  it("a photo under solid inks fails at the image; under a REVIEW method it is the coordinator's; a photo method prints it", () => {
    const photo = doc([logo([], { tone: "continuous" })], SCREEN);
    expect(find(run(photo, [OPTION]), "TONE_NOT_ALLOWED")).toEqual([
      expect.objectContaining({ level: "fail", surfaceCode: "FRONT", elementId: "logo" }),
    ]);
    expect(run(photo, [OPTION]).result).toBe("Fail");
    const review = find(run(photo, [{ ...OPTION, overLimitPolicy: "REVIEW" }]), "TONE_NOT_ALLOWED");
    expect(review).toEqual([expect.objectContaining({ level: "note" })]);
    const print = { ...OPTION, toneMode: "PHOTO", inkMode: "PROCESS_SPOT", maxColours: 6 };
    expect(ids(run(photo, [print]))).not.toContain("TONE_NOT_ALLOWED");
  });

  it("an image not read yet says nothing: the server reads it at submission", () => {
    const report = run(doc([imageEl("logo")], SCREEN), [OPTION]);
    expect(ids(report)).not.toContain("TONE_NOT_ALLOWED");
    expect(ids(report)).not.toContain("COLOR_COUNT_EXCEEDED");
  });

  it("white of the design's own (a text) without white ink is refused off white stock", () => {
    const noWhite = { ...OPTION, whiteInk: false };
    const words = doc([textEl("t", { color: "#FFFFFF" })], SCREEN);
    expect(find(run(words, [noWhite]), "WHITE_NOT_AVAILABLE")).toEqual([
      expect.objectContaining({
        level: "fail",
        message: expect.stringContaining("Bỏ màu trắng"),
      }),
    ]);
    expect(ids(run(words, [OPTION]))).not.toContain("WHITE_NOT_AVAILABLE");
    expect(ids(run(words, [noWhite], { template: paper }))).not.toContain("WHITE_NOT_AVAILABLE");
  });

  it("a white background is a reminder, off white stock only", () => {
    const image = doc([logo(["#FFFFFF"])], withInks(["#FFFFFF"]));
    const { assetId } = imageEl("logo");
    const assets = {
      [assetId]: {
        status: "ready" as const,
        contentType: "image/png",
        sizeBytes: 100,
        whiteBackground: true,
      },
    };
    expect(find(run(image, [OPTION], { assets }), "WHITE_BACKGROUND")).toEqual([
      expect.objectContaining({
        level: "note",
        elementId: "logo",
        message: expect.stringContaining("Kraft nâu"),
      }),
    ]);
    expect(ids(run(image, [OPTION], { assets, template: paper }))).not.toContain(
      "WHITE_BACKGROUND",
    );
    expect(ids(run(image, [OPTION]))).not.toContain("WHITE_BACKGROUND");
    // Without white ink the ground is left bare, not printed as a box.
    expect(ids(run(image, [{ ...OPTION, whiteInk: false }], { assets }))).not.toContain(
      "WHITE_BACKGROUND",
    );
  });

  it("an image's white areas are a reminder where the method has no white ink, off white stock only", () => {
    const offset = { ...OPTION, whiteInk: false, toneMode: "PHOTO", inkMode: "PROCESS_SPOT" };
    const photo = doc([logo([], { name: "ly.jpg", tone: "continuous" })], SCREEN);
    const { assetId } = imageEl("logo");
    const assets = {
      [assetId]: {
        status: "ready" as const,
        contentType: "image/jpeg",
        sizeBytes: 100,
        whiteBackground: true,
        whiteAreas: true,
      },
    };
    const roomy = { ...offset, maxColours: 6 };
    const report = run(photo, [roomy], { assets });
    expect(find(report, "WHITE_AREAS_BARE")).toEqual([
      {
        ruleId: "WHITE_AREAS_BARE",
        level: "note",
        surfaceCode: "FRONT",
        elementId: "logo",
        message:
          "Ảnh “ly.jpg” có vùng trắng. Cách in này không có mực trắng nên vùng đó sẽ lộ màu của Kraft nâu. " +
          "Nếu bạn cần màu trắng thật, hãy đổi cách in.",
      },
    ]);
    expect(ids(report)).not.toContain("WHITE_BACKGROUND");
    expect(ids(report)).not.toContain("WHITE_NOT_AVAILABLE");
    expect(report.issues.filter(({ level }) => level === "fail")).toEqual([]);

    const bare = (...args: Parameters<typeof run>) =>
      ids(run(...args)).includes("WHITE_AREAS_BARE");
    // White paper is white already; white ink prints it; no white areas, or not known; a photo refused has one message.
    expect(bare(photo, [roomy], { assets, template: paper })).toBe(false);
    expect(bare(photo, [{ ...roomy, whiteInk: true }], { assets })).toBe(false);
    expect(bare(photo, [roomy])).toBe(false);
    expect(bare(photo, [{ ...roomy, toneMode: "SOLID" }], { assets })).toBe(false);
    // Left to the coordinator, both are worth knowing.
    const review = { ...roomy, toneMode: "SOLID", overLimitPolicy: "REVIEW" };
    expect(ids(run(photo, [review], { assets }))).toEqual(
      expect.arrayContaining(["TONE_NOT_ALLOWED", "WHITE_AREAS_BARE"]),
    );
    // A logo as well; one that is all white is told that nothing of it prints.
    const says = (document: DesignDocument) =>
      find(run(document, [roomy], { assets }), "WHITE_AREAS_BARE").map(({ message }) => message);
    expect(says(doc([logo(["#D82C35"])], withInks(["#D82C35"])))).toEqual([
      expect.stringContaining("Ảnh “logo.png” có vùng trắng"),
    ]);
    expect(says(doc([logo([])], SCREEN))).toEqual([
      expect.stringContaining("Ảnh “logo.png” chỉ có màu trắng"),
    ]);
  });
});
