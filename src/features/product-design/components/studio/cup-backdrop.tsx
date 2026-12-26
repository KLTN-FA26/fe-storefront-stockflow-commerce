"use client";

import Image from "next/image";

import type { Hex, RectMm } from "../../engine";

/**
 * Under the stage's canvas: the stock's colour where the choice prints (`paper`; a wrap reaches past the cup's outline,
 * and white artwork on kraft must still be seen there), then the picture of the cup. Decoration only: the canvas is
 * what is read and clicked.
 */
export function CupBackdrop({
  url,
  cup,
  sheets,
  paper,
  bounds,
  cssPxPerMm: k,
}: {
  url: string;
  cup: RectMm;
  sheets: RectMm[];
  paper: Hex | null;
  bounds: RectMm;
  cssPxPerMm: number;
}) {
  const place = (box: RectMm) => ({
    left: (box.x - bounds.x) * k,
    top: (box.y - bounds.y) * k,
    width: box.width * k,
    height: box.height * k,
  });
  return (
    <div aria-hidden data-cup-behind="" className="pointer-events-none absolute inset-0">
      {paper
        ? sheets.map((sheet) => (
            <div
              key={`${sheet.x},${sheet.y}`}
              className="absolute"
              style={{ ...place(sheet), backgroundColor: paper }}
            />
          ))
        : null}
      <div className="absolute" style={place(cup)}>
        <Image src={url} alt="" fill unoptimized draggable={false} />
      </div>
    </div>
  );
}
