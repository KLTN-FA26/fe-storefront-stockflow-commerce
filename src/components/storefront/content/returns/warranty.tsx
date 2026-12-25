import { onTone } from "@/constants/tones";
import { RETURNS } from "@/content/pages/returns";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { RichText } from "../rich-text";
import css from "./warranty.module.css";

/** "Keep dry" and "keep away from sunlight" as cartons carry them the world over (ISO 780), drawn to one size. */
function KeepDry() {
  return (
    <svg viewBox="8 -4 88 104" aria-hidden="true" className={css.mark}>
      <path d="M8 58a42 34 0 0 1 84 0q-7-7-14 0q-7-7-14 0q-7-7-14 0q-7-7-14 0q-7-7-14 0q-7-7-14 0z" />
      <path
        d="M50 56v32a8 8 0 0 1-16 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="5.4"
        strokeLinecap="round"
      />
      <path d="M24-1v13M41-4v13M59-4v13M76-1v13" stroke="currentColor" strokeWidth="5" />
    </svg>
  );
}
function KeepShaded() {
  return (
    <svg viewBox="6 -4 88 104" aria-hidden="true" className={css.mark}>
      <circle cx="50" cy="25" r="11.5" />
      <path
        d="M50 7V-4M32.5 14.5L23.5 5.5M67.5 14.5L76.5 5.5M28 32H15M72 32H85"
        stroke="currentColor"
        strokeWidth="5"
      />
      <path d="M50 42L94 74V84L50 53L6 84V74z" />
      <path d="M27 78h46v18.7H27z" />
    </svg>
  );
}

/** How long the print is warranted, on the side of a carton, with the two marks that say how it must be kept. */
export function Warranty() {
  const { id, title, term, lead, keep, text } = RETURNS.warranty;
  return (
    <section
      id={id}
      data-head="kraft"
      aria-labelledby={`${id}-title`}
      {...onTone("kraft")}
      className={cn("text-ink-primary scroll-mt-[var(--header-h)] overflow-clip", css.board)}
    >
      <div
        className={cn(
          contentContainer,
          "page-screen grid grid-cols-[calc(39*var(--u))_1fr] gap-x-[calc(4*var(--u))] pt-[calc(4*var(--u))] pb-[calc(5*var(--u))]",
        )}
      >
        <div className="flex flex-col justify-between">
          <h2 id={`${id}-title`} className="heading-page">
            <span className="text-chapter block">{title}</span>{" "}
            <span className="-ml-[0.05em] block text-[length:calc(11.2*var(--u))] leading-[1.2] whitespace-nowrap">
              {term}
            </span>
          </h2>
          <div>
            <p className="heading-page text-section text-balance">{lead}</p>
            {text.map((paragraph) => (
              <p key={paragraph} className="text-read mt-3 text-pretty">
                <RichText text={paragraph} />
              </p>
            ))}
          </div>
        </div>
        <ul className="grid grid-cols-2 content-end gap-x-[calc(3*var(--u))]">
          <li>
            <KeepDry />
            <p className="heading-page text-section mt-[calc(1.6*var(--u))] max-w-[calc(14*var(--u))]">
              {keep.dry}
            </p>
          </li>
          <li>
            <KeepShaded />
            <p className="heading-page text-section mt-[calc(1.6*var(--u))] max-w-[calc(14*var(--u))]">
              {keep.shaded}
            </p>
          </li>
        </ul>
      </div>
    </section>
  );
}
