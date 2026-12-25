import Image from "next/image";

import { DEFAULT_NAME } from "../cup-demo-artwork";
import { PRINT_ZONES } from "../data/landing-assets";
import measured from "./papers.measured.json";
import css from "./papers.module.css";

/**
 * The two papers of a sale, laid one after the other on the sheet of paper photographed on the desk: a sample of the
 * company's quote, without a price, and the last page of its contract, signed by both sides. scripts/measure-papers.py
 * draws them, ink and paper in one picture, and measures what the page lays over them and what the lens looks at.
 * Rectangles are [x, y, width, height] in PDF points of the page.
 */

const PAGE = { width: measured.page[0]!, height: measured.page[1]! };

const sheet = PRINT_ZONES.sheet;
/** An A4 page is a little narrower than the photographed sheet and stands in its middle. */
const PAGE_WIDTH = sheet.height * (9 / 16) * (PAGE.width / PAGE.height);
const PAGE_LEFT = sheet.left + (sheet.width - PAGE_WIDTH) / 2;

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
  /** 0 to 1: how far it stands closer in a high window and further off in a low one, to show as much of the page. */
  fit: number;
}

/** The lens on a point of the page, given in points. */
const shot = (x: number, y: number, rest: Omit<Shot, "fx" | "fy">): Shot => ({
  fx: PAGE_LEFT + (x / PAGE.width) * PAGE_WIDTH,
  fy: sheet.top + (y / PAGE.height) * sheet.height,
  ...rest,
});
const across = PAGE.width / 2;
const { stamps } = measured.signed;

/** The lens's positions over the desk, in the order the stage visits them. */
export const SHOTS = {
  /** Still turning down to the desk: leant further back, not yet as close. */
  arrive: shot(across, 440, { s: 1.08, cx: 11.5, cy: 4, tilt: 34, fit: 0 }),
  /** The sheet on the desk, whole, with the pen beside it. */
  desk: shot(across, 440, { s: 1.14, cx: 13, cy: 1, tilt: 21, fit: 0.4 }),
  /** The quote's head and who it is for, the page's upper edge on the wood under the header. */
  quote: shot(across, 215, { s: 1.42, cx: 19, cy: 0, tilt: 9, fit: 1 }),
  /** A little on, to the last of its goods: what follows them stays under the names at the foot. */
  goods: shot(across, 229, { s: 1.5, cx: 20, cy: 0, tilt: 7, fit: 1 }),
  /** Back, while the contract's signature page is laid over. */
  turn: shot(across, 560, { s: 1.3, cx: 17, cy: 2, tilt: 15, fit: 0.6 }),
  /** The two signature blocks. */
  signatures: shot(across, stamps[0]![1]! + 18, { s: 1.6, cx: 22.5, cy: 1, tilt: 8, fit: 1 }),
  /** Down into the empty paper under the signatures, until there is nothing else. */
  white: shot(across, 712, { s: 4.7, cx: 0, cy: 0, tilt: 0, fit: 1 }),
} as const;

/** What of the picture's height a window like the one these were set in shows (1853 x 920). */
const SHOWN = 0.8215;
/** How far the wood, which goes on past its photograph, reaches over the picture's own upper edge, in shares of its height. */
const OVER = 0.15;

/**
 * How the lens suits a window: how much closer it stands there (`near`), and how large the desk is laid out for it, so
 * that the browser draws it once, as sharp as it is where the lens rests longest (`fine`; `ratio`: pixels to one of the
 * page's). `below`: how far down the desk waits, all of its wood out of sight, until the camera turns to it.
 */
export function lensFor(width: number, height: number, ratio: number) {
  const tall = Math.max((width * 9) / 16, height);
  const near = Math.min(1.25, height / tall / SHOWN);
  return {
    near,
    fine: Math.max(1, (SHOTS.signatures.s * near) / ratio),
    below: height + OVER * tall,
  };
}

const share = (value: number) => `${(value * 100).toFixed(3)}%`;
/** Across the picture of a page, which is the whole photographed sheet; and down it. */
const horizontal = (points: number) =>
  share(
    (sheet.width - PAGE_WIDTH) / 2 / sheet.width + (points * PAGE_WIDTH) / PAGE.width / sheet.width,
  );
const vertical = (points: number) => share(points / PAGE.height);
const span = (points: number) => share((points * PAGE_WIDTH) / PAGE.width / sheet.width);
/** A size in points as a share of the picture's width, whatever that is. */
const cqw = (points: number) =>
  `${((points * PAGE_WIDTH * 100) / PAGE.width / sheet.width).toFixed(3)}cqw`;

/** From the top of a line set solid to its baseline, and how wide a bold capital runs, in shares of its size. */
const RISE = 0.838;
const LETTER = 0.76;

/** The line the quote is addressed to: whoever the visitor's name stands for, in the document's own face. */
function Buyer({ name }: { name: string }) {
  const [x, line, most, room] = measured.quote.buyer as [number, number, number, number];
  const text = (name === DEFAULT_NAME ? "Quý Công ty" : name).toLocaleUpperCase("vi");
  const size = Math.min(most, room / (text.length * LETTER));
  return (
    <span className={css.buyer} aria-hidden>
      <span style={{ left: horizontal(x), top: vertical(line - RISE * size), fontSize: cqw(size) }}>
        {text}
      </span>
    </span>
  );
}

/** They are drawn at the size they are shown in, so they go out as they are. */
const picture = {
  width: measured.picture[0]!,
  height: measured.picture[1]!,
  unoptimized: true,
  fetchPriority: "low",
} as const;

/** One page on the desk's blank sheet (`PRINT_ZONES.sheet`), inside the plate's box, so it moves with the picture. */
function Paper({ id, name }: { id: "quote" | "signed"; name: string }) {
  return (
    <figure data-paper={id} className={css.paper}>
      {id === "quote" ? (
        <>
          <Image
            {...picture}
            src="/landing/docs/quote.webp"
            alt="Báo giá mẫu: mặt hàng, quy cách in, số lượng theo thùng và điều khoản thương mại; cột giá để trống"
          />
          <Buyer name={name} />
        </>
      ) : (
        <>
          <span className={css.shadow} />
          <Image
            {...picture}
            src="/landing/docs/contract-signed.webp"
            alt="Trang ký của hợp đồng mẫu: hai bên đã ký điện tử, bên mua ký bằng mã xác thực (OTP)"
          />
          {stamps.map(([x, y, width, height], index) => (
            // The bare paper over a signature not given yet.
            <Image
              {...picture}
              key={x}
              data-pending
              src={`/landing/docs/unsigned-${index}.webp`}
              alt=""
              className={css.pending}
              style={{
                left: horizontal(x!),
                top: vertical(y!),
                width: span(width!),
                height: vertical(height!),
              }}
            />
          ))}
        </>
      )}
    </figure>
  );
}

export function Papers({ name, only }: { name: string; only?: "quote" | "signed" }) {
  return (
    <div
      className={css.papers}
      style={{
        left: share(sheet.left),
        top: share(sheet.top),
        width: share(sheet.width),
        height: share(sheet.height),
      }}
    >
      {(["quote", "signed"] as const).map((id) =>
        only && only !== id ? null : <Paper key={id} id={id} name={name} />,
      )}
    </div>
  );
}
