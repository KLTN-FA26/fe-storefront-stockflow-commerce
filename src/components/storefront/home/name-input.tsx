"use client";

import type { ComponentProps } from "react";

import { DEFAULT_NAME, NAME_MAX } from "./cup-demo-artwork";

/** What of a text fits on the cup: one letter too many changes nothing, a longer text ends with its last whole word. */
export function shortened(text: string, before: string) {
  if (text.length <= NAME_MAX) return text;
  if (text.length === before.length + 1) return before;
  const cut = text.slice(0, NAME_MAX + 1);
  const end = cut.lastIndexOf(" ");
  return end > 0 ? cut.slice(0, end).trimEnd() : text.slice(0, NAME_MAX);
}

/** Said beside every field for the name, from shortly before it takes no more. */
export const limitOf = (name: string) =>
  name.length >= NAME_MAX - 3 ? `Tối đa ${NAME_MAX} ký tự` : "";

/**
 * The field the visitor's name is typed into, wherever it stands: a click selects the name, so typing replaces it; left
 * empty, it is the default one again.
 */
export function NameInput({
  name,
  onName,
  ...props
}: Pick<ComponentProps<"input">, "id" | "className" | "aria-describedby"> & {
  name: string;
  onName: (name: string) => void;
}) {
  return (
    <input
      {...props}
      value={name}
      autoComplete="off"
      spellCheck={false}
      size={1}
      onFocus={(event) => event.target.select()}
      // The first press selects it all; left to the browser, letting go would put the caret where it landed.
      onMouseDown={(event) => {
        if (document.activeElement === event.currentTarget) return;
        event.preventDefault();
        event.currentTarget.focus();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key !== "Escape") return;
        onName(DEFAULT_NAME);
        event.currentTarget.blur();
      }}
      onBlur={() => {
        if (!name.trim()) onName(DEFAULT_NAME);
      }}
      onChange={(event) => onName(shortened(event.target.value, name))}
    />
  );
}
