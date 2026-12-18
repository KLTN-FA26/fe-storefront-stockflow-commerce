import { describe, expect, it } from "vitest";

import type { DesignDocument, DesignElement } from "../document/schema";
import { runPreflight } from "../preflight/run";
import type { PreflightInput } from "../preflight/types";
import { VARIANT_OK } from "../preflight/rules/variant";
import type { PreflightPrintOption } from "../preflight/rules/print";
import { createSurfaces } from "../surfaces";
import { bagM, sizer, textEl } from "./fixtures";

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
};

const doc = (elements: DesignElement[], print?: DesignDocument["print"]): DesignDocument => ({
  schemaVersion: print ? 2 : 1,
  templateCode: bagM.code,
  sku: bagM.sku,
  ...(print ? { print } : {}),
  surfaces: { FRONT: { background: { kind: "none" }, elements } },
});
const SCREEN = { methodCode: "SCREEN", layout: "ONE_SIDE", underbase: false, inks: [] };

const run = (document: DesignDocument, printOptions?: readonly PreflightPrintOption[]) => {
  const input: PreflightInput = {
    document,
    template: bagM,
    surfaces: createSurfaces(bagM),
    sizer,
    assets: {},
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
