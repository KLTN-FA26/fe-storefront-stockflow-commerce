import type { ArtworkKind } from "@/features/product-design/schemas-artwork";

/**
 * The design library of the mock (docs 12 §4.13, `GET /design-library-items/studio`): four backgrounds and four
 * elements of one to four colours, in the BE's canonical outlines (`M L C Z`, long side 1000). Plain figures drawn for
 * the mock, not the library itself. ASSUMPTION (mock only): `key` is any 64 hex digits; the BE's is the outlines' SHA-256.
 */

const n = (v: number) => String(Math.round(v * 10) / 10);
type Figure = { slot: number; rule: "nonzero" | "evenodd"; d: string };

const polygon = (points: readonly (readonly [number, number])[]) =>
  `${points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${n(x)} ${n(y)}`).join(" ")} Z`;
const box = (x: number, y: number, w: number, h: number) =>
  polygon([
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
/** An ellipse as four Béziers. */
function oval(cx: number, cy: number, rx: number, ry = rx) {
  const [kx, ky] = [rx * 0.5523, ry * 0.5523];
  const curve = (...v: number[]) => `C ${v.map(n).join(" ")}`;
  return [
    `M ${n(cx + rx)} ${n(cy)}`,
    curve(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry),
    curve(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy),
    curve(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry),
    curve(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy),
    "Z",
  ].join(" ");
}
const figure = (slot: number, ...d: string[]): Figure => ({
  slot,
  rule: d.length > 1 ? "evenodd" : "nonzero",
  d: d.join(" "),
});

type Entry = {
  name: string;
  group: number;
  colours: string[];
  height?: number;
  shapes: Figure[];
};

const GROUPS: Record<ArtworkKind, string[]> = {
  BACKGROUND: ["Hình học", "Cà phê và trà"],
  ELEMENT: ["Hình cơ bản", "Đồ uống và bánh"],
};
const ENTRIES: Record<ArtworkKind, Entry[]> = {
  BACKGROUND: [
    {
      name: "Chấm bi",
      group: 0,
      colours: ["#1F4D3A"],
      shapes: [figure(0, oval(250, 250, 90)), figure(0, oval(750, 750, 90))],
    },
    {
      name: "Kẻ sọc đôi",
      group: 0,
      colours: ["#C98D4E", "#1F4D3A"],
      height: 500,
      shapes: [figure(0, box(0, 60, 1000, 90)), figure(1, box(0, 310, 1000, 40))],
    },
    {
      name: "Hạt cà phê",
      group: 1,
      colours: ["#4A2A1A", "#C98D4E", "#1F4D3A"],
      shapes: [
        figure(0, oval(280, 300, 150, 200)),
        figure(1, oval(280, 300, 20, 170)),
        figure(2, oval(740, 720, 110, 60)),
      ],
    },
    {
      name: "Bốn màu",
      group: 0,
      colours: ["#DC2626", "#FACC15", "#16A34A", "#2563EB"],
      shapes: [
        figure(0, oval(250, 250, 120)),
        figure(1, oval(750, 250, 120)),
        figure(2, oval(250, 750, 120)),
        figure(3, oval(750, 750, 120)),
      ],
    },
  ],
  ELEMENT: [
    {
      name: "Vòng tròn",
      group: 0,
      colours: ["#1F4D3A"],
      shapes: [figure(0, oval(500, 500, 500), oval(500, 500, 420))],
    },
    {
      name: "Khung hai lớp",
      group: 0,
      colours: ["#1F4D3A", "#C98D4E"],
      height: 600,
      shapes: [
        figure(0, box(0, 0, 1000, 600), box(40, 40, 920, 520)),
        figure(1, box(80, 80, 840, 440), box(100, 100, 800, 400)),
      ],
    },
    {
      name: "Ly mang đi",
      group: 1,
      colours: ["#FFFFFF", "#4A2A1A", "#C98D4E"],
      shapes: [
        figure(
          0,
          polygon([
            [200, 200],
            [800, 200],
            [700, 1000],
            [300, 1000],
          ]),
        ),
        figure(1, box(150, 0, 700, 200)),
        figure(
          2,
          polygon([
            [237.5, 450],
            [762.5, 450],
            [725, 750],
            [275, 750],
          ]),
        ),
      ],
    },
    {
      name: "Bánh bốn màu",
      group: 1,
      colours: ["#C98D4E", "#DC2626", "#FACC15", "#4A2A1A"],
      height: 800,
      shapes: [
        figure(0, oval(500, 500, 500, 300)),
        figure(1, oval(500, 330, 400, 200)),
        figure(2, oval(500, 130, 130)),
        figure(3, box(200, 560, 600, 60)),
      ],
    },
  ],
};

/** The body of `GET /design-library-items/studio?kind=`. */
export function artworkOf(kind: ArtworkKind) {
  const prefix = kind === "BACKGROUND" ? "b" : "e";
  const groupId = (index: number) => `${prefix}0000000-0000-4000-8000-00000000000${index}`;
  return {
    groups: GROUPS[kind].map((name, i) => ({ id: groupId(i), name, sortOrder: (i + 1) * 10 })),
    items: ENTRIES[kind]
      .map(({ group, height = 1000, ...entry }, i) => ({
        ...entry,
        id: `${prefix}1111111-0000-4000-8000-00000000000${i}`,
        groupId: groupId(group),
        key: `${prefix}${i}`.padEnd(64, "0"),
        width: 1000,
        height,
      }))
      .sort((a, b) => a.groupId.localeCompare(b.groupId)),
  };
}
