/**
 * The text templates of the mock (docs 12 §4.13, `GET /design-library-texts/studio`): two groups, one to three colours,
 * one template with an outline and one in lines set to the left. Plain sayings made up for the mock.
 */

const GROUP_IDS = ["70000000-0000-4000-8000-000000000001", "70000000-0000-4000-8000-000000000002"];

type Part = {
  content: string;
  fontCode: string;
  sizePt: number;
  slot: number;
  xMm: number;
  yMm: number;
  bold?: boolean;
  align?: "left" | "center" | "right";
  letterSpacingEm?: number;
  outline?: { slot: number; widthMm: number };
};
const part = (p: Part) => ({
  bold: false,
  italic: false,
  align: "center" as const,
  letterSpacingEm: 0,
  lineHeight: 1.2,
  ...p,
});

const template = (n: number, group: 0 | 1, name: string, colours: string[], parts: Part[]) => ({
  id: `71111111-0000-4000-8000-00000000000${n}`,
  groupId: GROUP_IDS[group],
  name,
  colours,
  parts: parts.map(part),
});

/** The body of `GET /design-library-texts/studio`. */
export const MOCK_TEXT_TEMPLATES = {
  groups: ["Lời chào và cảm ơn", "Cà phê và trà"].map((name, i) => ({
    id: GROUP_IDS[i],
    name,
    sortOrder: (i + 1) * 10,
  })),
  items: [
    template(
      1,
      0,
      "Cảm ơn bạn",
      ["#DC2626", "#1E3A8A"],
      [
        { content: "Cảm ơn", fontCode: "lobster", sizePt: 48, slot: 0, xMm: 0, yMm: -6 },
        {
          content: "BẠN ĐÃ GHÉ QUÁN",
          fontCode: "montserrat",
          sizePt: 12,
          bold: true,
          slot: 1,
          xMm: 0,
          yMm: 8,
        },
      ],
    ),
    template(
      2,
      0,
      "Xin chào",
      ["#111111"],
      [{ content: "Xin chào", fontCode: "pacifico", sizePt: 40, slot: 0, xMm: 0, yMm: 0 }],
    ),
    template(
      3,
      1,
      "Trà sữa ba màu",
      ["#78350F", "#FACC15", "#DC2626"],
      [
        {
          content: "Trà",
          fontCode: "lobster",
          sizePt: 36,
          slot: 0,
          align: "right",
          xMm: -1,
          yMm: 0,
          outline: { slot: 1, widthMm: 0.6 },
        },
        { content: "sữa", fontCode: "lobster", sizePt: 36, slot: 2, align: "left", xMm: 1, yMm: 0 },
      ],
    ),
    template(
      4,
      1,
      "Bốn màu",
      ["#78350F", "#FACC15", "#DC2626", "#16A34A"],
      [
        { content: "C", fontCode: "bungee", sizePt: 40, slot: 0, xMm: -16, yMm: 0 },
        { content: "A", fontCode: "bungee", sizePt: 40, slot: 1, xMm: -5, yMm: 0 },
        { content: "F", fontCode: "bungee", sizePt: 40, slot: 2, xMm: 5, yMm: 0 },
        { content: "É", fontCode: "bungee", sizePt: 40, slot: 3, xMm: 15, yMm: 0 },
      ],
    ),
  ],
};
