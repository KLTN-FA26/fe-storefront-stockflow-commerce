import { PageNotice } from "@/components/storefront/page-notice";

import { GoodsPicture } from "./goods-picture";

import type { ReactNode } from "react";

/**
 * What a list says to a customer who has nothing in it yet: the way to the first one, beside the goods as they come from
 * the shelf. Blank cups and bags say by themselves what is missing, a design.
 */
export function FirstOne({
  title,
  children,
  action,
  goods,
}: {
  title: string;
  children: ReactNode;
  /** The way on, a `cta()` each. */
  action: ReactNode;
  /** The goods beside it, by name; each stands on the ground of its kind. */
  goods: readonly string[];
}) {
  return (
    <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1fr)_45%]">
      <PageNotice title={title} action={action}>
        {children}
      </PageNotice>
      <div aria-hidden="true" className="flex h-44 gap-2 lg:h-auto lg:min-h-64 lg:gap-3">
        {goods.map((name) => (
          <GoodsPicture
            key={name}
            said={[name]}
            sizes="(min-width: 64rem) 32vw, 100vw"
            tall={0.82}
            rise={0.08}
            className="h-full min-w-0 flex-1 rounded-[var(--r-md)]"
          />
        ))}
      </div>
    </div>
  );
}
