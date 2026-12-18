import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";

import { createDesign } from "../api";
import { confirmedPrintText } from "../print-labels";
import {
  listSourceFiles,
  sourceFileDownloadUrl,
  sourceFileRefusal,
  uploadSourceFile,
} from "../source-files";
import { designBackend } from "./design-backend";

// FE-02 §A7, §A9 (SF-9): source files beside a design; the print the coordinator confirmed.
afterEach(() => vi.restoreAllMocks());

const file = (name: string, bytes = 10) => new File([new Uint8Array(bytes)], name);

describe("source files", () => {
  it("refuses before sending: another format, over 50 MB, the 21st", () => {
    expect(sourceFileRefusal(file("logo.ai"), 0)).toBeNull();
    expect(sourceFileRefusal(file("logo.png"), 0)).toMatch(/Định dạng không hỗ trợ/);
    expect(sourceFileRefusal({ name: "big.pdf", size: 51 * 1024 * 1024 } as File, 0)).toMatch(
      /50 MB/,
    );
    expect(sourceFileRefusal(file("x.svg"), 20)).toMatch(/Đã đủ 20 tệp/);
  });

  it("uploads, lists newest first, gives a download link; 415 for a format it does not take", async () => {
    await designBackend();
    const design = await createDesign({ variantSlug: "cup-paper-12oz-wht", name: "Ly" });
    await uploadSourceFile(design.id, file("logo.ai"), "k1");
    await uploadSourceFile(design.id, file("menu.pdf"), "k2");
    const listed = await listSourceFiles(design.id);
    expect(listed.map((f) => f.originalName)).toEqual(["menu.pdf", "logo.ai"]);
    const link = await sourceFileDownloadUrl(design.id, listed[0]!.sourceFileId);
    expect(link.url).toMatch(/^blob:mock\/source\//);
    const refused = await uploadSourceFile(design.id, file("logo.png"), "k3").catch(
      (e: unknown) => e,
    );
    expect(refused).toBeInstanceOf(ApiError);
    expect(refused).toMatchObject({ status: 415 });
  });
});

describe("the confirmed print", () => {
  it("reads 'In lụa · Một mặt · 2 màu (3 bản)'", () => {
    expect(
      confirmedPrintText({
        methodName: "In lụa",
        layout: "ONE_SIDE",
        colourCount: 2,
        plateCount: 3,
      }),
    ).toBe("In lụa · Một mặt · 2 màu (3 bản)");
  });
});
