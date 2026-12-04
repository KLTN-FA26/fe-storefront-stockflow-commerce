import type { Design, ProjectSummary } from "./types";

export const approvedProjectDesigns = (designs: readonly Design[] | undefined) =>
  designs?.filter((design) => design.status === "APPROVED") ?? [];

/**
 * The projects "Trao đổi chung" offers for a quote: a quote is asked over approved designs only, so a
 * project whose summary says none is approved is left out; a summary without the count is kept.
 */
export const quotableProjects = <T extends Pick<ProjectSummary, "approvedCount">>(
  projects: readonly T[] | undefined,
) =>
  projects?.filter((project) => project.approvedCount === undefined || project.approvedCount > 0) ??
  [];
