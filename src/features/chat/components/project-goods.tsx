"use client";

import { Plus } from "lucide-react";
import { createContext, useContext } from "react";

import { cn } from "@/lib/cn";

import type { ReactNode } from "react";
import type { Good } from "../goods";

/** The goods a project is shown by: none while they are being read, null where nothing is designed yet. */
export type ShowProjectGoods = (goods: readonly Good[] | null) => ReactNode;

/**
 * Reads the designs of one of the customer's projects. They are the design feature's, which this one does not import:
 * the page gives the function that reads them (components/storefront/chat-pictures.tsx).
 */
export type ReadProjectGoods = (projectId: string, show: ShowProjectGoods) => ReactNode;

const ReadContext = createContext<ReadProjectGoods | null>(null);

export const ProjectDrawings = ReadContext.Provider;

/** `children` with the goods of a design project, as its own page shows them; null where it holds no design. */
export function ProjectGoods({
  projectId,
  children,
}: {
  projectId: string | null | undefined;
  children: ShowProjectGoods;
}) {
  const read = useContext(ReadContext);
  return read && projectId ? read(projectId, children) : children(null);
}

/** Stands where the goods will: never a cup nobody has designed. */
export function NoDesignYet({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-bg-muted text-ink-primary flex items-center justify-center rounded-[var(--r-sm)]",
        className,
      )}
    >
      <Plus className="size-5" />
    </span>
  );
}
