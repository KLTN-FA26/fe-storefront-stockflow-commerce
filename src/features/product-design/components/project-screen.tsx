"use client";

import { STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import { isDesignGone } from "../errors";
import { useProject, useProjectDesigns } from "../queries";
import { type DesignableCatalogue } from "./new-design-dialog";
import { ProjectBody, type ProjectAsk } from "./project-body";
import { ProjectsSignIn } from "./project-list-states";
import { ProjectNotFound, ProjectReadError, ProjectSkeleton } from "./project-screen-states";

import type { ReactNode } from "react";
import type { QuoteStates } from "./earlier-quotes";
import type { WithQuote } from "./project-cover-standing";

type ProjectScreenProps = {
  projectId: string;
  /** The catalogue's printable products, for the first design and the next ones. */
  catalogue: DesignableCatalogue;
  /** What to open at once: `?ask=quote` ("Xin báo giá" on a design, K3), `?ask=design` (an empty project's shelf). */
  ask?: ProjectAsk | undefined;
  /** How far a quote request is, drawn by the page. */
  renderProgress?: ((requestId: string) => ReactNode) | undefined;
  /** What the quote that answered says of itself, read by the page. */
  withQuote?: WithQuote | undefined;
  /** Where the project's quotes stand, read by the page. */
  quoteStates?: QuoteStates | "reading" | undefined;
};

/**
 * `/design/projects/[id]` (spec 2026-11-12 §5): signed-in customers only, like the other design
 * screens (ruling R18).
 */
export function ProjectScreen(props: ProjectScreenProps) {
  const signedIn = useSignedIn();
  if (signedIn) return <SignedInProject {...props} />;
  if (signedIn === undefined) return <ProjectSkeleton />;
  return <ProjectsSignIn from={STORE_ROUTES.design.project(props.projectId)} />;
}

function SignedInProject({ projectId, ...body }: ProjectScreenProps) {
  const project = useProject(projectId);
  const designs = useProjectDesigns(projectId);
  // A project that is gone (reset, deleted elsewhere) is not kept on screen from the cache.
  if (project.isError && isDesignGone(project.error)) return <ProjectNotFound />;
  if (project.data) return <ProjectBody project={project.data} designs={designs} {...body} />;
  if (project.isError) {
    return (
      <ProjectReadError
        error={project.error}
        onRetry={() => void project.refetch()}
        retrying={project.isFetching}
      />
    );
  }
  return <ProjectSkeleton />;
}
