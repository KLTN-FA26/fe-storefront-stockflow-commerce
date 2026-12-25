import { cn } from "@/lib/cn";

/**
 * The one button of the public pages: one shape and one weight, in the ink of whatever it stands on. `screen` is the
 * action of a whole screen, `row` one beside other things; `outline` is the second of two.
 */
export function cta({
  size = "row",
  look = "solid",
}: { size?: "row" | "screen"; look?: "solid" | "outline" } = {}): string {
  return cn(
    "m-press inline-flex items-center justify-center gap-2 rounded-[var(--r-sm)] font-semibold whitespace-nowrap",
    size === "screen" ? "text-support h-13 px-7" : "text-note h-11 px-5",
    look === "solid"
      ? "bg-ink-primary text-bg-surface"
      : "text-ink-primary border-ink-primary border",
  );
}
