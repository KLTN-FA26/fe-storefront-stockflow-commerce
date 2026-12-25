import { type CSSProperties, type Ref } from "react";

import { emsOf } from "@/components/storefront/ems";
import { inkCalled } from "@/components/storefront/home/cup-demo-artwork";
import { limitOf, shortened } from "@/components/storefront/home/name-input";
import { PRIVACY } from "@/content/pages/privacy";
import { cn } from "@/lib/cn";

import css from "./letter.module.css";

const { field } = PRIVACY.letter;
/** In the page's unit: the largest a name is set, and the room a long one is made to fit. */
const LARGEST = 9.2;
const ROOM = 64;
/** The invitation has the strip to itself, no button is beside it. */
const INVITATION = "7";

export const sizeOf = (name: string) =>
  name ? Math.min(LARGEST, ROOM / emsOf(name.toLocaleUpperCase("vi"))).toFixed(2) : INVITATION;

/**
 * The strip's one word, in the ink it is printed in: a field, so that a visitor who has tried no name yet can do so
 * here. It is as wide as what stands in it, and so is the black bar that covers it. Unlike the fields of the other pages
 * it stays empty when it is left so: that is what this page tells of.
 */
export function NameOnPaper({
  ref,
  name,
  ink,
  bar,
  still,
  onType,
  className,
}: {
  ref: Ref<HTMLInputElement>;
  name: string;
  ink: string;
  /** Over a name that is erased: as large as it was, its width in pixels. */
  bar: { width: number; size: string } | undefined;
  /** Not to be typed into now. */
  still: boolean;
  onType: (name: string) => void;
  className?: string | false;
}) {
  const style: CSSProperties & { "--size": string } = {
    color: name ? inkCalled(ink).colour : undefined,
    width: bar?.width,
    "--size": bar?.size ?? sizeOf(name),
  };
  return (
    <>
      <label className={cn(css.field, className)}>
        <span className="sr-only">{field.label}</span>
        <span
          data-covered={bar ? "" : undefined}
          data-empty={name || bar ? undefined : ""}
          className={cn("heading-page", css.name)}
          style={style}
        >
          <span aria-hidden="true">{name || field.empty}</span>
          <input
            ref={ref}
            value={name}
            readOnly={still}
            placeholder={bar ? "" : field.empty}
            autoComplete="off"
            spellCheck={false}
            size={1}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== "Escape") return;
              if (event.key === "Escape" && !still) onType("");
              event.currentTarget.blur();
            }}
            onChange={(event) => onType(shortened(event.target.value, name))}
          />
        </span>
      </label>
      <span aria-live="polite" className={cn("text-note", css.limit, className)}>
        {limitOf(name)}
      </span>
    </>
  );
}
