/**
 * The carton's label as the system prints it (the back end's `CartonLabelSheet`): the LPN in large type, the count in
 * a black badge, the QR code, then the SKU and what is in the box, and the Code 128 barcode at the foot. Both codes
 * are real: they were worked out once for this sample LPN and are kept here as their bars, so a scanner reads it.
 */
const LPN = "LPN-20261112-000418";
/** 21 rows of 21 modules, a row a hexadecimal number. */
const QR =
  "1fc37f 104141 175d5d 175e5d 17595d 105141 1fd57f 1d00 17c97c 485a1 1fc5a5 1a08fc a75d3 17f3 1fc325 1052e6 1754ad 1759ac 175520 104911 1fd924";
/** The widths of its bars and gaps in turn, in modules. */
const BARS =
  "2112141321313131211133211221321131412212313212212312121122321141311221321131412122221213222232111411222331112";

export const LABEL_WIDTH = 1200;
export const LABEL_HEIGHT = 940;
/** A thermal head's black on paper: never quite black. */
const INK = "#23211f";

/** Draws the print of one label on a clear canvas; the paper is the photograph's own. */
export function drawCartonLabel(canvas: HTMLCanvasElement, name: string) {
  canvas.width = LABEL_WIDTH;
  canvas.height = LABEL_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const family = getComputedStyle(document.body).fontFamily;
  const left = 70;
  const right = LABEL_WIDTH - 70;
  ctx.fillStyle = INK;
  ctx.textBaseline = "alphabetic";
  const text = (
    value: string,
    x: number,
    y: number,
    size: number,
    weight: number,
    most: number,
  ) => {
    let shown = value;
    // A long value is set smaller before it is cut short, as the printer's own layout does.
    let set = size;
    do ctx.font = `${weight} ${set}px ${family}`;
    while (ctx.measureText(shown).width > most && (set -= 2) > size * 0.66);
    while (ctx.measureText(shown).width > most && shown.length > 4)
      shown = `${shown.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
    ctx.fillText(shown, x, y);
    return ctx.measureText(shown).width;
  };
  const side = 230;
  const rows = QR.split(" ");
  const cell = side / rows.length;
  rows.forEach((row, y) => {
    const bits = parseInt(row, 16);
    for (let x = 0; x < rows.length; x += 1)
      if (bits & (1 << (rows.length - 1 - x)))
        ctx.fillRect(right - side + x * cell, 62 + y * cell, cell + 0.4, cell + 0.4);
  });
  text(LPN, left, 140, 74, 800, right - side - left - 40);
  ctx.beginPath();
  ctx.roundRect(left, 192, 330, 92, 16);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.globalCompositeOperation = "destination-out";
  text("1000 / 1000", left + 30, 257, 50, 800, 290);
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = INK;
  ctx.fillRect(left, 322, right - left, 5);
  const field = (caption: string, value: string, y: number, weight: number) => {
    text(caption, left, y, 32, 700, 150);
    text(value, left + 160, y, 52, weight, right - left - 160);
  };
  field("SKU", "LY-GIAY-12OZ", 396, 800);
  field("HÀNG", `Ly giấy 12 oz, ${name}`, 474, 600);
  const modules = [...BARS].reduce((sum, width) => sum + Number(width), 0);
  // Ten modules of quiet zone stay clear at either end.
  const module_ = (LABEL_WIDTH - 60) / (modules + 20);
  let x = 30 + module_ * 10;
  [...BARS].forEach((width, index) => {
    const wide = Number(width) * module_;
    if (index % 2 === 0) ctx.fillRect(x, 540, wide, 290);
    x += wide;
  });
}
