import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";

/** The three lines of a template a designer must read, with what the check does about each. */
const PARTS = [
  {
    swatch: "bg-[color-mix(in_srgb,var(--print-brick)_22%,var(--stock-white))]",
    name: "Vùng in",
    text: "Chi tiết nằm ngoài vùng này bị chặn.",
  },
  {
    swatch:
      "border border-dashed border-print-indigo bg-[color-mix(in_srgb,var(--print-brick)_22%,var(--stock-white))]",
    name: "Vùng an toàn",
    text: "Chi tiết sát mép vùng này chỉ được nhắc.",
  },
  {
    swatch: "bg-stock-kraft",
    name: "Đường nối",
    text: "Khi in quấn quanh thân, chi tiết nằm trên đường nối bị chặn.",
  },
] as const;

/** A paper cup's wall laid flat: print area, safe area and the two edges that meet when it is rolled. */
export function TemplateFigure() {
  return (
    <figure>
      <svg
        viewBox="0 0 640 330"
        role="img"
        aria-label="Khuôn in của thân ly trải phẳng: vùng in, vùng an toàn ở trong, đường nối ở hai mép"
        className="text-ink-primary w-full"
      >
        <path d="M24 104Q320 -36 616 104L540 314Q320 212 100 314Z" fill="var(--stock-white)" />
        <path
          d="M44 112Q320 -14 596 112L530 294Q320 200 110 294Z"
          fill="var(--print-brick)"
          fillOpacity="0.22"
        />
        <path
          d="M72 124Q320 12 568 124L514 270Q320 186 126 270Z"
          fill="none"
          stroke="var(--print-indigo)"
          strokeWidth="1.5"
          strokeDasharray="6 5"
        />
        <text
          x="320"
          y="150"
          textAnchor="middle"
          fontSize="58"
          fill="var(--print-brick)"
          className="[font-family:var(--font-public-serif)] font-semibold italic [font-stretch:75%]"
        >
          {DEFAULT_NAME}
        </text>
        <path
          d="M24 104L100 314M616 104L540 314"
          fill="none"
          stroke="var(--stock-kraft)"
          strokeWidth="6"
        />
      </svg>
      <figcaption>
        <dl className="mt-5 grid grid-cols-3 gap-x-6">
          {PARTS.map((part) => (
            <div key={part.name}>
              <dt className="text-ink-primary flex items-center gap-2 font-semibold">
                <span aria-hidden="true" className={`h-3.5 w-6 shrink-0 ${part.swatch}`} />
                {part.name}
              </dt>
              <dd className="text-ink-secondary mt-1 text-[0.9375rem] leading-6 text-pretty">
                {part.text}
              </dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  );
}
