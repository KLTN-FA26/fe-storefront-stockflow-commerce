"use client";

import { ProjectScreen } from "@/features/product-design/components/project-screen";

import { useDesignableCatalogue } from "../../designable-products";

/** The catalogue is read here (the design feature does not know it), as on `/design`. */
export function ProjectWithCatalog({
  projectId,
  askQuote = false,
}: {
  projectId: string;
  askQuote?: boolean;
}) {
  const catalogue = useDesignableCatalogue();
  return <ProjectScreen projectId={projectId} catalogue={catalogue} askQuote={askQuote} />;
}
