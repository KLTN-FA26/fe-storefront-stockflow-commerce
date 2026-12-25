import { cn } from "@/lib/cn";

import { Unbroken } from "../unbroken";

/** The title of a part, read on into the sentence it begins: every part of the page opens as its letter does. */
export function Opened({
  id,
  title,
  says,
  className,
}: {
  /** Of the part; its title is named after it. */
  id: string;
  title: string;
  says: string;
  className?: string;
}) {
  return (
    <div className={cn("text-chapter text-pretty", className)}>
      <h2 id={`${id}-ten`} className="heading-page inline">
        <Unbroken text={title} />
      </h2>{" "}
      <p className="inline">
        <Unbroken text={says} />
      </p>
    </div>
  );
}
