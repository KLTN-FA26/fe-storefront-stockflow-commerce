import type { LucideIcon } from "lucide-react";

/** The top of an auth form: the page's one h1 and a line on who it is for. */
export function AuthHeading({
  title,
  description,
}: {
  /** The screens name one; on paper the words stand alone. */
  icon?: LucideIcon;
  title: string;
  description?: string | undefined;
}) {
  return (
    <div className="space-y-2">
      <h1 className="heading-page text-chapter text-ink-primary">{title}</h1>
      {description ? (
        <p className="text-support text-ink-secondary text-balance">{description}</p>
      ) : null}
    </div>
  );
}
