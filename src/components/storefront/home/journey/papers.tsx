import { PRINT_ZONES } from "../data/landing-assets";
import css from "./journey.module.css";

/**
 * The papers of a sale, laid one after another on the sheet of paper photographed on the desk: pages of PDFs the system's own document code drew from its sample sale, with
 * the company as the seller. Nothing on them is typed here - this file only says which part of each page is looked
 * at, which rows arrive one after another, and which figure is framed. Rectangles are [x, y, width, height] in PDF
 * points of an A4 page (595.28 x 841.89), read off the rendered pages.
 */

const PAGE = { width: 595.28, height: 841.89 };

type Box = readonly [number, number, number, number];

interface Paper {
  id: string;
  src: string;
  caption: string;
  /** Parts that arrive in turn, top to bottom. */
  arrives: readonly Box[];
  /** The figures that matter on this page. */
  framed: readonly Box[];
}

export const PAPERS: readonly Paper[] = [
  {
    id: "quote",
    src: "/landing/docs/quote.webp",
    caption: "Báo giá: giá theo thùng cho từng mẫu",
    arrives: [
      [56, 305, 498, 115],
      [56, 420, 498, 116],
      [56, 536, 498, 92],
      [56, 628, 498, 38],
      [56, 666, 498, 58],
      [56, 724, 498, 20],
    ],
    framed: [[318, 724, 236, 20]],
  },
  {
    id: "signed",
    src: "/landing/docs/contract-signed.webp",
    caption: "Hợp đồng: hai bên ký điện tử",
    arrives: [
      [111, 604, 182, 72],
      [346, 604, 182, 72],
    ],
    framed: [
      [112, 605, 180, 69],
      [346, 605, 180, 69],
    ],
  },
  {
    id: "plan",
    src: "/landing/docs/contract-plan.webp",
    caption: "Hợp đồng: các đợt thanh toán",
    arrives: [
      [85, 541, 469, 33],
      [85, 574, 469, 45],
      [85, 619, 469, 20],
    ],
    framed: [[421, 541, 133, 78]],
  },
];

const horizontal = (points: number) => `${(points / PAGE.width) * 100}%`;
const vertical = (points: number) => `${(points / PAGE.height) * 100}%`;
const placed = ([x, y, width, height]: Box) => ({
  left: horizontal(x),
  top: vertical(y),
  width: horizontal(width),
  height: vertical(height),
});

/** Laid inside the desk plate's box, on its blank sheet (`PRINT_ZONES.sheet`), so each page moves with the picture. */
export function Papers() {
  const zone = PRINT_ZONES.sheet;
  return (
    <div
      className={css.papers}
      style={{
        left: `${zone.left * 100}%`,
        top: `${zone.top * 100}%`,
        width: `${zone.width * 100}%`,
        height: `${zone.height * 100}%`,
      }}
    >
      {PAPERS.map((paper) => (
        <figure key={paper.id} data-paper className={css.paper}>
          <div className={css.page}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a page laid under boxes placed in its own points */}
            <img src={paper.src} alt={paper.caption} loading="lazy" />
            {paper.arrives.map((box, index) => (
              <span key={`a${index}`} data-arrives className={css.unwritten} style={placed(box)} />
            ))}
            {paper.framed.map((box, index) => (
              <span key={`f${index}`} data-framed className={css.framed} style={placed(box)} />
            ))}
          </div>
        </figure>
      ))}
    </div>
  );
}
