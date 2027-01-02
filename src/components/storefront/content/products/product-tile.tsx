import { cta } from "@/components/storefront/cta";
import { IntentLink } from "@/components/storefront/intent-link";
import { onTone, type Tone } from "@/constants/tones";
import { withFigures } from "@/lib/catalog/goods-words";
import { cn } from "@/lib/cn";

import css from "./product-tile.module.css";

import type { ReactNode } from "react";

export function ProductTiles({ children }: { children: ReactNode }) {
  return <div className="grid lg:grid-cols-2">{children}</div>;
}

interface ProductTileProps {
  /** Its place on the page, where another page's link to it leads. */
  id?: string | undefined;
  name: string;
  text: string;
  href: string;
  /** What the button does; the name of the product is added for who does not see the product. */
  label: string;
  /** The ground it stands on. */
  tone: Tone;
  /** It is wider than it is tall: a bowl, a box. */
  wide: boolean;
  /** The thing itself; it fills the square it is given. */
  children: ReactNode;
}

/** One product on a half of the window, in the colour of its kind. All of it leads where its button does. */
export function ProductTile({
  id,
  name,
  text,
  href,
  label,
  tone,
  wide,
  children,
}: ProductTileProps) {
  return (
    <section
      id={id}
      aria-label={name}
      data-wide={wide || undefined}
      {...onTone(tone)}
      className={cn(
        "group bg-bg-surface text-ink-primary relative scroll-mt-[var(--header-h)] lg:last:odd:col-span-2",
        css.tile,
      )}
    >
      {/* The header stands in the colour under it: that of the left one where there are two. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 lg:group-even:hidden"
      />
      <div className={cn("self-center px-4 pt-10 sm:px-6 sm:py-10 lg:px-10 xl:px-0", css.words)}>
        <h2 className="heading-page text-chapter text-balance">{withFigures(name)}</h2>
        {text ? <p className="text-read mt-4 max-w-[26em] text-pretty">{text}</p> : null}
        <IntentLink
          href={href}
          aria-label={`${label}: ${name.charAt(0).toLowerCase()}${name.slice(1)}`}
          className={cn(cta({ size: "screen" }), "mt-7 after:absolute after:inset-0 after:z-1")}
        >
          {label}
        </IntentLink>
      </div>
      <div className={cn("aspect-square self-end", css.picture)}>{children}</div>
    </section>
  );
}
