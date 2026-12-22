import Image from "next/image";

import { cn } from "@/lib/cn";

/** The three lines of a template a designer must read, with what the check does about each. */
const PARTS = [
  { name: "Vùng in", text: "Chi tiết nằm ngoài vùng này bị chặn." },
  { name: "Vùng an toàn", text: "Chi tiết sát mép vùng này chỉ được nhắc." },
  { name: "Đường nối", text: "Khi in quấn quanh thân, chi tiết nằm trên đường nối bị chặn." },
] as const;

/** The key to the lines of the sheet. */
export function TemplateKey({ className }: { className?: string }) {
  const marks = [
    <path key="in" d="M2 2H54V22H2Z" fill="none" stroke="var(--print-indigo)" strokeWidth="2.5" />,
    <path
      key="an-toan"
      d="M0 12H56"
      stroke="var(--print-indigo)"
      strokeWidth="2.5"
      strokeDasharray="9 6"
    />,
    <path key="noi" d="M0 5H56V19H0Z" fill="var(--print-indigo)" />,
  ];
  return (
    <ul className={cn("space-y-3 text-base leading-6 font-semibold", className)}>
      {PARTS.map((part, index) => (
        <li key={part.name} className="flex items-center gap-x-4">
          <svg aria-hidden="true" viewBox="0 0 56 24" className="h-6 w-14 shrink-0">
            {marks[index]}
          </svg>
          {part.name}
        </li>
      ))}
    </ul>
  );
}

export function TemplateParts() {
  return (
    <dl className="divide-border-default -mt-3 divide-y">
      {PARTS.map((part) => (
        <div key={part.name} className="grid grid-cols-[11rem_1fr] items-baseline py-3">
          <dt className="heading-serif-small">{part.name}</dt>
          <dd className="text-read text-pretty">{part.text}</dd>
        </div>
      ))}
    </dl>
  );
}

/*
 * The sheet's own geometry, in the pixels of its picture: the wall of a 12 oz cup is a ring's piece about one centre,
 * and every line of the template is an arc or a ray of the same ring.
 */
const WIDTH = 2600;
const HEIGHT = 1330;
const MM = 8.898;
const CENTRE = [WIDTH / 2, 348 * MM] as const;
/** The print, in millimetres from the centre, and half the angle it opens to. */
const PRINT = { outer: 336, inner: 228, half: 0.4125 } as const;

const at = (radius: number, angle: number) =>
  `${(CENTRE[0] + radius * MM * Math.sin(angle)).toFixed(1)} ${(CENTRE[1] - radius * MM * Math.cos(angle)).toFixed(1)}`;

/** The outline of the print, drawn `inset` millimetres inside its edge. */
function ring(inset: number): string {
  const outer = PRINT.outer - inset;
  const inner = PRINT.inner + inset;
  const [far, near] = [PRINT.half - inset / outer, PRINT.half - inset / inner];
  const arc = (radius: number, sweep: 0 | 1) =>
    `A${(radius * MM).toFixed(1)} ${(radius * MM).toFixed(1)} 0 0 ${sweep}`;
  return `M${at(outer, -far)}${arc(outer, 1)} ${at(outer, far)}L${at(inner, near)}${arc(inner, 0)} ${at(inner, -near)}Z`;
}

/** A strip along an edge of the sheet: where the wall is glued to its other end. `side` is -1 on the left. */
const seam = (side: -1 | 1) =>
  `M${at(345, side * 0.4275)}L${at(345, side * 0.4125)}L${at(219, side * 0.4125)}L${at(219, side * 0.4355)}Z`;

/** The cup's wall laid flat, printed. A plotter's pen goes round it once and leaves its lines on it: the print area, the safe area and
 * the seam. */
export function TemplateSheet({ className }: { className?: string }) {
  return (
    <figure
      role="img"
      aria-label="Khuôn in của thân ly trải phẳng: vùng in, vùng an toàn ở trong, đường nối ở hai mép"
      className={cn("[filter:drop-shadow(var(--sh-leaf))]", className)}
    >
      <Image
        src="/print/sheet-fan.webp"
        alt=""
        width={WIDTH}
        height={HEIGHT}
        priority
        sizes="66rem"
        className="h-auto w-full"
      />
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="absolute inset-0 size-full overflow-visible"
      >
        <mask id="khuon-but" maskUnits="userSpaceOnUse" x="0" y="0" width={WIDTH} height={HEIGHT}>
          <path
            d={ring(1)}
            pathLength={1}
            fill="none"
            stroke="white"
            strokeWidth="150"
            strokeDasharray="1"
            className="m-draw"
          />
        </mask>
        <g mask="url(#khuon-but)">
          <path d={seam(-1) + seam(1)} fill="var(--print-indigo)" />
          <path d={ring(0)} fill="none" stroke="var(--print-indigo)" strokeWidth="5" />
          {/* White dashes between dark ones: one of the two shows on every colour of the print. */}
          <path d={ring(4.5)} fill="none" stroke="var(--print-indigo)" strokeWidth="5" />
          <path
            d={ring(4.5)}
            fill="none"
            stroke="var(--stock-white)"
            strokeWidth="5"
            strokeDasharray="22 16"
          />
        </g>
      </svg>
    </figure>
  );
}
