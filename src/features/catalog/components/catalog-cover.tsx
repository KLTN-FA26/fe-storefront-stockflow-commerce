import { DeskCover, DeskTitle } from "@/components/storefront/desk/desk-page";

import type { ReactNode } from "react";

/** The cover of the catalogue and of a search in it, whoever looks at it and whatever its list is doing. */
export function CatalogCover({
  title,
  children,
  action,
  aside,
  foot,
}: {
  title: string;
  /** One sentence, or what was found. */
  children?: ReactNode;
  action?: ReactNode;
  aside?: ReactNode;
  foot?: ReactNode;
}) {
  return (
    <DeskCover tone="ochre" aside={aside} foot={foot}>
      <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
        <div className="min-w-0">
          <DeskTitle className="break-words">{title}</DeskTitle>
          {children ? <div className="text-read mt-1 text-pretty">{children}</div> : null}
        </div>
        {action}
      </div>
    </DeskCover>
  );
}
