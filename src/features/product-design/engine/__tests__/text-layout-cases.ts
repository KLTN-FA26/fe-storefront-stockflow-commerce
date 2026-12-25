/**
 * Bộ ca dàn chữ dùng chung với storefront (`product-design/engine/__tests__/text-layout-cases.ts`, hai file giống hệt nhau):
 * mẫu soạn ở Kho mẫu phải nằm đúng chỗ đó trong studio. Sửa thì chép sang bên kia và chạy test hai bên.
 */

/** Bề rộng giả của chữ ở cỡ 100 px: mỗi ký tự một bề rộng, cặp "AV" kéo sát lại như kerning thật. */
export const measureCase = (text: string) => ({
  width:
    Array.from(text).reduce((sum, char) => sum + 30 + ((char.codePointAt(0) ?? 0) % 37), 0) -
    12 * (text.split("AV").length - 1),
  ascent: 95 + (text.includes("Ấ") ? 14 : 0),
  descent: 27,
});

const base = {
  content: "HELLO",
  sizePt: 40,
  bold: false,
  italic: false,
  align: "center" as "left" | "center" | "right",
  letterSpacingEm: 0,
  lineHeight: 1.2,
};

export const LAYOUT_CASES = [
  { name: "một dòng", style: base },
  { name: "giãn chữ", style: { ...base, letterSpacingEm: 0.15, sizePt: 12.5 } },
  { name: "co chữ", style: { ...base, letterSpacingEm: -0.05 } },
  {
    name: "nhiều dòng canh trái",
    style: { ...base, content: "CÀ PHÊ\nmỗi ngày", align: "left" as const },
  },
  {
    name: "nhiều dòng canh phải, dòng sát",
    style: { ...base, content: "Tết\nẤm áp\nAVA", align: "right" as const, lineHeight: 0.8 },
  },
  { name: "dòng trống ở giữa", style: { ...base, content: "a\n\nb", letterSpacingEm: 0.1 } },
];

/** `[rộng, cao, [trái, rộng, chân chữ] của từng dòng]`, mm. */
export const LAYOUT_EXPECTED: Readonly<
  Record<string, readonly [number, number, readonly (readonly [number, number, number])[]]>
> = {
  "một dòng": [31.891, 16.933, [[-15.946, 31.891, 4.798]]],
  "giãn chữ": [12.612, 5.292, [[-6.306, 12.612, 1.499]]],
  "co chữ": [29.069, 16.933, [[-14.534, 29.069, 4.798]]],
  "nhiều dòng canh trái": [
    60.537,
    33.867,
    [
      [-30.268, 43.321, -3.669],
      [-30.268, 60.537, 13.264],
    ],
  ],
  "nhiều dòng canh phải, dòng sát": [
    31.186,
    33.867,
    [
      [-3.034, 18.627, -5.503],
      [-15.593, 31.186, 5.786],
      [-5.009, 20.602, 17.074],
    ],
  ],
  "dòng trống ở giữa": [
    7.62,
    50.8,
    [
      [-3.739, 7.479, -12.136],
      [0, 0, 4.798],
      [-3.81, 7.62, 21.731],
    ],
  ],
};
