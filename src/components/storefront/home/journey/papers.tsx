import { PRINT_ZONES } from "../data/landing-assets";
import css from "./journey.module.css";

/**
 * The papers of a sale, laid one after another on the sheet of paper photographed on the desk: pages of PDFs the
 * system's own document code drew from its sample sale, with the company as the seller. Nothing on them is typed
 * here - this file only says where the lens goes on each page, which lines it holds sharp, which figures a
 * highlighter is drawn across and which signature blocks are still to come. Everything outside the sharp lines stays
 * out of focus, so a page is never a wall of small print and nothing like an account number can be read.
 * Rectangles are [x, y, width, height] in PDF points of an A4 page (595.28 x 841.89), read off the rendered pages.
 */

const PAGE = { width: 595.28, height: 841.89 };

type Box = readonly [number, number, number, number];

interface Paper {
  id: "quote" | "signed" | "plan";
  src: string;
  alt: string;
  /** The lines held sharp while nothing moves: top and bottom, in points down the page. */
  sharp: readonly [number, number];
  /** Figures the highlighter is drawn across, in the order it goes. */
  marked: readonly Box[];
  /** Blocks that are not on the page yet when it is laid down: the two signatures. */
  pending: readonly Box[];
}

export const PAPERS: readonly Paper[] = [
  {
    id: "quote",
    src: "/landing/docs/quote.webp",
    alt: "Bảng báo giá: giá theo thùng cho từng mẫu và tổng cộng thanh toán",
    sharp: [660, 748],
    marked: [[334, 724, 176, 18]],
    pending: [],
  },
  {
    id: "signed",
    src: "/landing/docs/contract-signed.webp",
    alt: "Trang ký của hợp đồng: hai bên đã ký điện tử, bên mua ký bằng mã OTP",
    sharp: [545, 682],
    marked: [],
    pending: [
      [344, 603, 184, 73],
      [110, 603, 184, 73],
    ],
  },
  {
    id: "plan",
    src: "/landing/docs/contract-plan.webp",
    alt: "Điều khoản thanh toán của hợp đồng: bảng các đợt thanh toán",
    sharp: [482, 634],
    marked: [
      [509, 544, 44, 15],
      [501, 577, 52, 15],
    ],
    pending: [],
  },
];

const sheet = PRINT_ZONES.sheet;
/** An A4 page is a little narrower than the photographed sheet and stands in its middle. */
const PAGE_WIDTH = sheet.height * (9 / 16) * (PAGE.width / PAGE.height);
const PAGE_LEFT = sheet.left + (sheet.width - PAGE_WIDTH) / 2;

/** A point of the page as a point of the desk's photograph, in shares of its width and height. */
const onDesk = (x: number, y: number) => ({
  fx: PAGE_LEFT + (x / PAGE.width) * PAGE_WIDTH,
  fy: sheet.top + (y / PAGE.height) * sheet.height,
});
/** A height down the page as the share the sharp window is given in. */
export const downPage = (y: number) => `${((y / PAGE.height) * 100).toFixed(2)}%`;

/** One position of the lens over the desk: what it looks at, how close, how far it leans, where that lands on screen. */
export interface Shot {
  /** The point looked at, in shares of the photograph. */
  fx: number;
  fy: number;
  /** How close: 1 shows the whole photograph. */
  s: number;
  /** Where the point stands on the screen, in percent of the picture's width and height off its middle. */
  cx: number;
  cy: number;
  /** How far the lens leans back from straight above, in degrees. */
  tilt: number;
  /** How far out of focus everything outside the sharp lines is, 0 to 1. */
  soft: number;
}

const shot = (x: number, y: number, rest: Omit<Shot, "fx" | "fy">): Shot => ({
  ...onDesk(x, y),
  ...rest,
});

/** The lens's positions over the desk, in the order the stage visits them. */
export const SHOTS = {
  /** Still turning down to the desk: leant further back, not yet as close. */
  arrive: shot(298, 440, { s: 1.08, cx: 11.5, cy: 4, tilt: 34, soft: 0.5 }),
  /** The sheet on the desk, whole, with the pen beside it. */
  desk: shot(298, 440, { s: 1.14, cx: 11.5, cy: 1, tilt: 21, soft: 0.3 }),
  /** The quote's first line: product, cartons, price a carton. */
  quoteLines: shot(318, 352, { s: 1.86, cx: 15.5, cy: 0, tilt: 10, soft: 1 }),
  /** Down the quote to what is to pay. */
  quoteTotal: shot(318, 702, { s: 1.98, cx: 15.5, cy: 3, tilt: 9, soft: 1 }),
  /** Back, while the contract's signature page is laid over. */
  turn: shot(298, 560, { s: 1.34, cx: 12, cy: 2, tilt: 17, soft: 0.6 }),
  /** The two signature blocks. */
  signatures: shot(319, 626, { s: 2.02, cx: 15.5, cy: 2, tilt: 9, soft: 1 }),
  /** The payment plan's table. */
  plan: shot(318, 566, { s: 1.9, cx: 15.5, cy: 1, tilt: 9, soft: 1 }),
} as const;

/** The quote's sharp lines while the lens reads its first row, before it goes down to the total. */
export const QUOTE_LINES: readonly [number, number] = [300, 424];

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
  return (
    <div
      className={css.papers}
      style={{
        left: `${sheet.left * 100}%`,
        top: `${sheet.top * 100}%`,
        width: `${sheet.width * 100}%`,
        height: `${sheet.height * 100}%`,
      }}
    >
      {PAPERS.map((paper) => (
        <figure
          key={paper.id}
          data-paper={paper.id}
          className={css.paper}
          // The sharp lines are given on the sheet, not on the page the timeline moves them on: what an animation
          // library puts on an element it also takes off again when it measures the page anew.
          style={
            {
              "--sharp-top": downPage(paper.sharp[0]),
              "--sharp-bottom": downPage(paper.sharp[1]),
            } as React.CSSProperties
          }
        >
          <div className={css.page}>
            {/* The page twice: once out of focus, once sharp and cut down to the lines that matter. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- a page laid under boxes placed in its own points */}
            <img src={paper.src} alt={paper.alt} loading="lazy" className={css.pageSoft} />
            {/* eslint-disable-next-line @next/next/no-img-element -- the same file, already fetched */}
            <img src={paper.src} alt="" aria-hidden loading="lazy" className={css.pageSharp} />
            {paper.pending.map((box, index) => (
              <span key={`p${index}`} data-pending className={css.pending} style={placed(box)} />
            ))}
            {paper.marked.map((box, index) => (
              <span key={`m${index}`} data-marked className={css.marked} style={placed(box)} />
            ))}
          </div>
        </figure>
      ))}
    </div>
  );
}
