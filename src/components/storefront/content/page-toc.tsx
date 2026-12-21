"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/cn";

export interface TocItem {
  id: string;
  title: string;
}

/**
 * The sticky table of contents of a content page. It lists only the sections present in the page (a section fed by
 * the back end draws nothing while its data is missing) and marks the one being read.
 */
export function PageToc({
  items,
  label = "Trên trang này",
}: {
  items: readonly TocItem[];
  label?: string;
}) {
  const [present, setPresent] = useState<readonly TocItem[]>(items);
  const [current, setCurrent] = useState<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    const update = () => setPresent(items.filter((item) => document.getElementById(item.id)));
    update();
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [items]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
        const first = present.find((item) => visible.get(item.id));
        if (first) setCurrent(first.id);
      },
      // The band just under the sticky header: a section is "being read" while its top part is in it.
      { rootMargin: "-120px 0px -55% 0px" },
    );
    for (const item of present) {
      const element = document.getElementById(item.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [present]);

  if (present.length < 2) return null;
  return (
    <nav aria-label={label} className="sticky top-[var(--sticky-top)]">
      <p className="text-ink-tertiary text-note mb-3 font-medium">{label}</p>
      <ol className="border-border-default space-y-1 border-l">
        {present.map((item) => {
          const active = item.id === current;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={active ? "location" : undefined}
                className={cn(
                  "text-note -ml-px block border-l-2 py-1.5 pr-2 pl-4 transition-colors",
                  "focus-visible:ring-accent focus-visible:ring-2 focus-visible:outline-none",
                  active
                    ? "border-accent text-ink-primary font-medium"
                    : "text-ink-secondary hover:text-ink-primary border-transparent",
                )}
              >
                {item.title}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
