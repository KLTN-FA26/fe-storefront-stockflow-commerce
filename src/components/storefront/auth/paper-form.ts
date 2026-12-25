import { cn } from "@/lib/cn";

/**
 * Puts the shared form parts inside it on the page's paper: the public pages' type sizes, field edges that are seen
 * (3.4:1 in both themes, where the hairline of the signed-in pages has 1.3:1) and the site's one focus ring. Set on a
 * wrapper, so a screen written for the signed-in pages takes it over unchanged.
 */
export const paperForm = cn(
  "text-pretty",
  "[--field-line:color-mix(in_srgb,var(--ink-primary)_52%,var(--bg-surface))]",
  // Bare paper in the light; in the dark a field is a shade lighter than what it lies on.
  "[--field:transparent] dark:[--field:color-mix(in_srgb,var(--ink-primary)_6%,var(--bg-surface))]",
  "[--input:var(--field-line)] [--muted-foreground:var(--ink-tertiary)] [--ring:var(--brand)]",
  "[--primary-foreground:var(--bg-surface)] [--primary:var(--brand)]",
  "[--danger:var(--danger-ink)] [--destructive:var(--danger-ink)]",

  "[&_[data-slot=label]]:text-support [&_[data-slot=label]]:leading-snug",
  "[&_label.text-danger]:text-ink-primary [&_p.text-danger]:font-medium",
  "[&_[data-slot=input]]:text-support [&_[data-slot=input]]:h-12 [&_[data-slot=input]]:px-3.5",
  "[&_[data-slot=textarea]]:text-support [&_[data-slot=textarea]]:min-h-24 [&_[data-slot=textarea]]:px-3.5",
  "[&_[role=combobox]]:text-support [&_[role=combobox]]:h-12 [&_[role=combobox]]:px-3.5",
  "[&_[role=combobox]]:border-(--field-line) [&_[role=combobox]]:shadow-none",
  "[&_:is([data-slot=input],[data-slot=textarea],[role=combobox])]:bg-(--field)",
  "[&_[data-slot=checkbox]]:size-6 [&_[data-slot=checkbox]_svg]:size-4.5",
  "[&_[data-slot=checkbox]:not([data-state=checked])]:bg-(--field)",
  "[&_:is([data-slot=input],[data-slot=textarea],[data-slot=button],[role=combobox])]:rounded-[var(--r-sm)]",

  "[&_[data-slot=button]]:border-0 [&_[data-slot=button]]:font-semibold",
  "[&_[data-slot=button][type=submit]]:text-support [&_[data-slot=button][type=submit]]:h-13",
  "[&_a[data-slot=button]]:text-support [&_a[data-slot=button]]:h-13",

  // The small print of those screens; and what the public pages do without: tints, little pictures, centred lines.
  "[&_:is(p,a,button).text-sm]:text-note [&_:is(p,div).text-xs]:text-note",
  "[&_p.bg-bg-subtle]:bg-transparent [&_p.bg-bg-subtle]:p-0",
  "[&_[data-slot=button]_svg:not(.animate-spin)]:hidden [&_p>svg]:hidden",
  "[&_p.text-center]:text-left [&_div.justify-center]:justify-start",
  "[&_a.text-accent]:text-ink-primary [&_a.text-accent]:underline [&_a.text-accent]:underline-offset-4",
  "[&_a.text-accent>svg]:hidden [&_.leading-5]:leading-normal",

  // The site's ring; and a field the browser scrolls to comes with its label out from under the header.
  "[&_[data-slot]]:scroll-mt-[calc(var(--header-h)+4rem)]",
  "[&_:is(a,button,[data-slot]):focus-visible]:outline-brand [&_:is(a,button,[data-slot]):focus-visible]:outline-2",
  "[&_:is(a,button,[data-slot]):focus-visible]:outline-offset-2 [&_:is(a,button,[data-slot]):focus-visible]:outline-solid",
  "[&_:is(a,button,[data-slot]):focus-visible]:ring-0 [&_[data-slot][aria-invalid=true]]:ring-0",
  "[&_[data-slot][aria-invalid=true]]:border-2 [&_[data-slot][aria-invalid=true]]:border-danger-ink",
);
