import type { BaseSyntheticEvent } from "react";

/**
 * After a send refused by the form's own checks, moves focus to the first field at fault when react-hook-form
 * could not: a list with no design chosen (its fieldset, described by its error) or a date row (a
 * picker, `aria-invalid`). A field RHF focused itself is left as is.
 */
export function focusFirstInvalid(event?: BaseSyntheticEvent): void {
  const form = event?.target instanceof HTMLFormElement ? event.target : null;
  if (!form) return;
  requestAnimationFrame(() => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      form.contains(active) &&
      active.getAttribute("aria-invalid") === "true"
    )
      return;
    form
      .querySelector<HTMLElement>(
        'fieldset[aria-describedby] [role="checkbox"]:not([disabled]), [aria-invalid="true"]',
      )
      ?.focus();
  });
}
