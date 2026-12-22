import { cn } from "@/lib/cn";

import { DEFAULT_NAME } from "../cup-demo-artwork";
import { PRINT_ZONES } from "../data/landing-assets";
import css from "./journey.module.css";
import measured from "./papers.measured.json";

/**
 * The two papers of a sale, laid one after the other on the sheet of paper photographed on the desk: pages of PDFs the
 * system's own document code drew from its sample sale, with the company as the seller. On those PDFs the buyer's name was
 * then made neutral and the freight line taken out (a unit price includes delivery). Nothing on them is typed here,
 * and nothing about where it stands either: the script that draws the pages (scripts/measure-papers.py) also measures
 * the lines that are marked, and every place below is worked out from that. Everything outside the sharp lines stays out
 * of focus, so a page is never a wall of small print and nothing like an account number can be read.
 * Rectangles are [x, y, width, height] in PDF points of the page.
 */

const PAGE = { width: measured.page[0]!, height: measured.page[1]! };

export type Box = readonly [number, number, number, number];

/** The smallest box round all of these, with some room round it. */
export function around(boxes: readonly (readonly number[])[], across: number, down: number): Box {
  const left = Math.min(...boxes.map(([x]) => x!)) - across;
  const top = Math.min(...boxes.map(([, y]) => y!)) - down;
  const right = Math.max(...boxes.map(([x, , width]) => x! + width!)) + across;
  const bottom = Math.max(...boxes.map(([, y, , height]) => y! + height!)) + down;
  return [left, top, right - left, bottom - top];
}
const middle = ([x, y, width, height]: Box) => [x + width / 2, y + height / 2] as const;

const { total, firstItem } = measured.quote;
/** The line that says what is to pay: its words and its figure, under one stroke of the highlighter. */
export const TOTAL = around([total.label, total.figure], 5, 2);
/** The two signatures, the buyer's first: a stamp's own frame and all that is written in it. */
export const STAMPS = measured.signed.stamps.map(({ box }) => around([box], 3, 3));
const SIGNED = around([...measured.signed.sides, ...STAMPS], 0, 0);

interface Paper {
  id: "quote" | "signed";
  src: string;
  soft: string;
  alt: string;
  /** The lines held sharp while nothing moves: top and bottom, in points down the page. */
  sharp: readonly [number, number];
  /** What the highlighter is drawn across. */
  marked: readonly Box[];
  /** Blocks that are not on the page yet when it is laid down: the two signatures. */
  pending: readonly Box[];
}

export const PAPERS: readonly Paper[] = [
  {
    id: "quote",
    src: "/landing/docs/quote.webp",
    soft: "/landing/docs/quote-soft.webp",
    alt: "Bảng báo giá: số lượng theo thùng, đơn giá từng mặt hàng và tổng cộng thanh toán",
    // What it is made up of stands over the total.
    sharp: [TOTAL[1] - 66, TOTAL[1] + TOTAL[3] + 6],
    marked: [TOTAL],
    pending: [],
  },
  {
    id: "signed",
    src: "/landing/docs/contract-signed.webp",
    soft: "/landing/docs/contract-signed-soft.webp",
    alt: "Trang ký của hợp đồng: hai bên đã ký điện tử, bên mua ký bằng mã xác thực (OTP)",
    sharp: [SIGNED[1] - 4, SIGNED[1] + SIGNED[3] + 6],
    marked: [],
    pending: STAMPS,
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
const across = PAGE.width / 2;

/** The lens's positions over the desk, in the order the stage visits them. */
export const SHOTS = {
  /** Still turning down to the desk: leant further back, not yet as close. */
  arrive: shot(across, 440, { s: 1.08, cx: 11.5, cy: 4, tilt: 34, soft: 0.5 }),
  /** The sheet on the desk, whole, with the pen beside it. */
  desk: shot(across, 440, { s: 1.14, cx: 11.5, cy: 1, tilt: 21, soft: 0.3 }),
  /** The quote's first line: product, cartons, price a carton. */
  quoteLines: shot(across + 20, (firstItem[0]! + firstItem[1]!) / 2 - 13, {
    s: 1.58,
    cx: 22.6,
    cy: 0,
    tilt: 10,
    soft: 1,
  }),
  /** Down the quote to what is to pay. */
  quoteTotal: shot(across + 20, middle(TOTAL)[1] - 30, { s: 1.6, cx: 23, cy: 3, tilt: 9, soft: 1 }),
  /** Back, while the contract's signature page is laid over. */
  turn: shot(across, 560, { s: 1.3, cx: 16.5, cy: 2, tilt: 17, soft: 0.6 }),
  /** The two signature blocks. */
  signatures: shot(middle(SIGNED)[0], middle(SIGNED)[1] + 10, {
    s: 1.6,
    cx: 23,
    cy: 2,
    tilt: 9,
    soft: 1,
  }),
  /** Down into the empty paper under the signatures, until there is nothing else. */
  white: shot(across, 703, { s: 4.7, cx: 0, cy: 0, tilt: 0, soft: 0 }),
} as const;

/** The quote's sharp lines while the lens reads its first item, before it goes down to the total. */
export const QUOTE_LINES: readonly [number, number] = [firstItem[0]! - 7, firstItem[1]! + 1];

const horizontal = (points: number) => `${(points / PAGE.width) * 100}%`;
const vertical = (points: number) => `${(points / PAGE.height) * 100}%`;
const placed = ([x, y, width, height]: Box) => ({
  left: horizontal(x),
  top: vertical(y),
  width: horizontal(width),
  height: vertical(height),
});

/**
 * Where the quote names its buyer: the line it is addressed to and the logo of each item, [left, baseline, size, room to
 * the right]. A visitor who typed a name reads their own there, set in the document's own face over the sample's.
 */
const NAMED = [
  { at: [107.1, 190.6, 11.4, 340], over: 118, buyer: true },
  { at: [170.6, 328.4, 10.2, 126], over: 47, buyer: false },
  { at: [170.6, 444.6, 10.2, 126], over: 47, buyer: false },
  { at: [192, 560.7, 10.2, 104], over: 47, buyer: false },
] as const;
/** From the top of a line set solid to its baseline, and how wide a bold letter runs, in shares of its size. */
const RISE = 0.837;

function Buyer({ name, soft = false }: { name: string; soft?: boolean }) {
  return (
    <span aria-hidden className={cn(css.buyer, soft && css.pageSoft)}>
      {NAMED.map(({ at: [x, line, size, room], over, buyer }) => {
        const text = buyer ? name.toLocaleUpperCase("vi") : name;
        const fits = Math.min(size, room / (text.length * (buyer ? 0.74 : 0.56)));
        return (
          <span
            key={line}
            style={{
              left: horizontal(x),
              top: vertical(line - RISE * size),
              minWidth: horizontal(over),
              height: vertical(size),
              lineHeight: `${(size / PAGE.width) * 100}cqw`,
              fontSize: `${(fits / PAGE.width) * 100}cqw`,
            }}
          >
            {text}
          </span>
        );
      })}
    </span>
  );
}

/** Laid inside the desk plate's box, on its blank sheet (`PRINT_ZONES.sheet`), so each page moves with the picture. */
export function Papers({ name }: { name: string }) {
  const own = name !== DEFAULT_NAME;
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
            {/* The page, and over it the same page out of focus, open at the lines that matter. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- a page laid under boxes placed in its own points */}
            <img src={paper.src} alt={paper.alt} decoding="async" fetchPriority="low" />
            {own && paper.id === "quote" ? <Buyer name={name} /> : null}
            {/* eslint-disable-next-line @next/next/no-img-element -- laid exactly over the one before */}
            <img
              src={paper.soft}
              alt=""
              aria-hidden
              decoding="async"
              fetchPriority="low"
              className={css.pageSoft}
            />
            {own && paper.id === "quote" ? <Buyer name={name} soft /> : null}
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
