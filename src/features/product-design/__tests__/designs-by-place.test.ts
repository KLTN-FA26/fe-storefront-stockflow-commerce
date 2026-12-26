import { describe, expect, it } from "vitest";

import { designsByPlace } from "../components/designs-by-place";
import { design, returnedDto } from "./fixtures";

const said = (...designs: Parameters<typeof designsByPlace>[0]) =>
  designsByPlace(designs).map((place) => place.said);

describe("designsByPlace", () => {
  it("counts the designs of a project by where each stands, the customer's own work first", () => {
    expect(
      said(
        design({ status: "APPROVED" }),
        design({ status: "PENDING_REVIEW" }),
        design({ status: "DRAFT" }),
        design({ status: "SALES_REVIEW" }),
        design(returnedDto()),
        design({ status: "DRAFT" }),
      ),
    ).toEqual(["1 bản cần sửa", "2 bản nháp", "2 bản đang duyệt", "1 bản đã duyệt"]);
  });

  it("names only the places that hold one, and counts no deleted design", () => {
    expect(said(design({ status: "APPROVED" }), design({ status: "ARCHIVED" }))).toEqual([
      "1 bản đã duyệt",
    ]);
    expect(said()).toEqual([]);
  });

  it("marks only the designs sent back: they wait until the customer changes them", () => {
    const places = designsByPlace([design(returnedDto()), design({ status: "DRAFT" })]);
    expect(places.map(({ returned }) => returned)).toEqual([true, false]);
  });
});
