import { describe, expect, it } from "vitest";

import { attributeText, descriptionPlace, factsOf, sortedImages } from "../selectors";
import { catalogGalleryDtoSchema } from "../schemas";
import { beGallery } from "./fixtures";

import type { CatalogAttribute } from "../types";

describe("sortedImages", () => {
  it("puts the primary image first, then the BE's sort order", () => {
    expect(sortedImages(catalogGalleryDtoSchema.parse(beGallery)).map(({ url }) => url)).toEqual([
      "https://cdn.example.vn/p/white.jpg",
      "https://cdn.example.vn/p/kraft.jpg",
    ]);
  });

  it("has none for a gallery that is empty or not there yet", () => {
    expect(sortedImages({ images: [] })).toEqual([]);
    expect(sortedImages(undefined)).toEqual([]);
  });
});

describe("descriptionPlace", () => {
  it("puts one short paragraph under the name", () => {
    expect(descriptionPlace("<p>Ly giấy <strong>hai lớp</strong> cách nhiệt.</p>")).toBe("lead");
    expect(descriptionPlace("Ly giấy hai lớp.")).toBe("lead");
  });

  it.each([
    ["two paragraphs", "<p>Một.</p><p>Hai.</p>"],
    ["a list", "<ul><li>Một</li></ul>"],
    ["a heading", "<h3>Chất liệu</h3>"],
    ["a line break", "<p>Một<br>Hai</p>"],
    ["a long text", `<p>${"dài ".repeat(60)}</p>`],
    ["a picture alone", '<p><img src="https://cdn.example.vn/a.jpg"></p>'],
  ])("gives %s a part of the page of its own", (_, html) => {
    expect(descriptionPlace(html)).toBe("section");
  });

  it("has no place for one that shows nothing", () => {
    expect([null, undefined, "", "<p></p>", "<p> </p>"].map(descriptionPlace)).toEqual(
      Array(5).fill(null),
    );
  });
});

describe("attributeText", () => {
  const attr = (more: Partial<CatalogAttribute>): CatalogAttribute => ({
    code: "A",
    name: "A",
    ...more,
  });

  it("writes a descriptive attribute by its data type", () => {
    expect(attributeText(attr({ values: ["Giấy", "PE"] }))).toBe("Giấy, PE");
    expect(attributeText(attr({ text: "2 lớp" }))).toBe("2 lớp");
    expect(attributeText(attr({ number: 1000, unit: "ml" }))).toBe("1.000 ml");
    expect(attributeText(attr({ number: 0 }))).toBe("0");
    expect(attributeText(attr({ bool: true }))).toBe("Có");
    expect(attributeText(attr({ bool: false }))).toBe("Không");
    expect(attributeText(attr({}))).toBe("");
  });
});

describe("factsOf", () => {
  it("lists the brand first, then the variant's own attributes that hold something", () => {
    expect(
      factsOf({
        brand: { id: "b1", name: "Nhà máy" },
        attributes: [
          { code: "MATERIAL", name: "Chất liệu", values: ["Giấy", "PE"] },
          { code: "HEIGHT", name: "Chiều cao", number: 94, unit: "mm" },
          { code: "NOTE", name: "Ghi chú", text: "" },
        ],
      }),
    ).toEqual([
      { label: "Thương hiệu", value: "Nhà máy" },
      { label: "Chất liệu", value: "Giấy, PE" },
      { label: "Chiều cao", value: "94 mm" },
    ]);
  });

  it("has none when the BE sends neither", () => {
    expect(factsOf({ brand: null, attributes: undefined })).toEqual([]);
  });
});
