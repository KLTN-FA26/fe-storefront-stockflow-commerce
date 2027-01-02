"use client";

import { useQuery } from "@tanstack/react-query";

import { goodsKind } from "@/components/storefront/desk/goods";
import { ProjectDrawings } from "@/features/chat/components/project-goods";
import { goodsOf, inShowOrder } from "@/features/product-design/components/project-goods";
import { useKeptPictures } from "@/features/product-design/draft-pictures";
import { projectQuery } from "@/features/product-design/project-queries";

import type { Good } from "@/features/chat/goods";
import type { ReadProjectGoods, ShowProjectGoods } from "@/features/chat/components/project-goods";
import type { DesignProject } from "@/features/product-design/types";
import type { ReactNode } from "react";

/** The goods of a project as its own page shows them, those its name speaks of first; `drawn`: of drafts, by their id. */
function goodsOfProject(
  { name, designs }: DesignProject,
  drawn: ReadonlyMap<string, string | null>,
): Good[] {
  const kind = goodsKind(name);
  const shown = inShowOrder(designs);
  const named = (design: (typeof shown)[number]) =>
    goodsKind(design.name, design.product.title) === kind;
  return [...shown.filter(named), ...shown.filter((design) => !named(design))].map((design) => {
    const { src, said = [] } = goodsOf(design);
    return {
      src: (drawn.has(design.id) ? drawn.get(design.id) : src) ?? null,
      said,
      designId: design.id,
    };
  });
}

/** Not to be read: goods of no name, which is not the same as none designed. */
const UNKNOWN = [{ src: null, said: [] }];

function ProjectRead({ projectId, children }: { projectId: string; children: ShowProjectGoods }) {
  const { data, isPending } = useQuery(projectQuery(projectId));
  const drawn = useKeptPictures(data?.designs ?? []);
  if (isPending) return children([]);
  if (!data) return children(UNKNOWN);
  return children(data.designs.length > 0 ? goodsOfProject(data, drawn) : null);
}

/** The designs of a project are the design feature's to read, the chat's to show. */
const readGoods: ReadProjectGoods = (projectId, show) => (
  <ProjectRead projectId={projectId}>{show}</ProjectRead>
);

/** Every chat page inside shows a design project by its own designs. */
export function ChatPictures({ children }: { children: ReactNode }) {
  return <ProjectDrawings value={readGoods}>{children}</ProjectDrawings>;
}
