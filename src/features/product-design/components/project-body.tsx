"use client";

import { useMemo, useState, type ReactNode } from "react";

import { deskColumn } from "@/components/storefront/desk/desk-page";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { cn } from "@/lib/cn";

import { projectActions, type Gate, type ProjectActions } from "../project-rules";
import { useProjectQuoteRequests } from "../quote-request-queries";
import { DeleteDesignDialog } from "./delete-design-dialog";
import { DesignLoadError } from "./design-list-states";
import { MockReviewPanel } from "./mock-review-panel";
import { MoveIntoProjectDialog } from "./move-into-project-dialog";
import { NewDesignDialog, type DesignableCatalogue } from "./new-design-dialog";
import { ProjectCover } from "./project-cover";
import { ProjectDesigns, ProjectDesignsSkeleton } from "./project-designs";
import { withPictures } from "./project-goods";
import { ProjectLibraryBlock } from "./project-library";
import { ProjectNextStep } from "./project-next-step";
import { ProjectQuoteSection } from "./project-quote-section";
import { projectStanding } from "./project-standing";
import { ProjectStart } from "./project-start";
import { useCreateGate } from "./use-create-gate";

import type { QuoteStates } from "./earlier-quotes";
import type { WithQuote } from "./project-cover-standing";
import type { useProjectDesigns } from "../queries";
import type { Design, DesignProject } from "../types";

/** Until the designs are read nothing can be asked of the project: every gate is shut. */
const WAITING: Gate = { allowed: false };
const WAITING_ACTIONS: ProjectActions = {
  createDesign: WAITING,
  addDesign: WAITING,
  archive: WAITING,
  submitSet: WAITING,
};

/** What the page was opened to do at once: ask the quote (K3), or pick the first product. */
export type ProjectAsk = "quote" | "design";

type BodyProps = {
  project: DesignProject;
  designs: ReturnType<typeof useProjectDesigns>;
  catalogue: DesignableCatalogue;
  ask?: ProjectAsk | undefined;
  renderProgress?: ((requestId: string) => ReactNode) | undefined;
  withQuote?: WithQuote | undefined;
  quoteStates?: QuoteStates | "reading" | undefined;
};

/** The designs on the left, the slip that asks a quote for them on the right; the project's own pictures below. */
export function ProjectBody({
  project,
  designs,
  catalogue,
  ask,
  renderProgress,
  withQuote,
  quoteStates,
}: BodyProps) {
  const [creating, setCreating] = useState(ask === "design");
  const [movingIn, setMovingIn] = useState(false);
  const [deleting, setDeleting] = useState<Design | null>(null);
  const [asking, setAsking] = useState(ask === "quote");
  const pictured = useMemo(() => withPictures(catalogue), [catalogue]);
  const open = project.status === "ACTIVE";
  const requests = useProjectQuoteRequests(project.id);
  const mayAsk = useHasPermission(PERM.designQuoteRequest) && open;
  const items = designs.data;
  const actions = items ? projectActions(project, items) : WAITING_ACTIONS;
  const createGate = useCreateGate(actions);
  const standing =
    items && !requests.isPending ? projectStanding(project, items, requests.data) : null;
  // The slip goes along with the designs it asks for while the whole of it fits in a window of a computer.
  const asked = (requests.data ?? []).reduce((sum, request) => sum + request.lines.length, 0);
  // Nothing in it and nothing asked: the whole width is for picking the first product.
  const bare = open && items?.length === 0 && !requests.data?.length;

  return (
    <div data-full="">
      <ProjectCover
        project={project}
        designs={items}
        standing={standing}
        closeGate={actions.archive}
        withQuote={withQuote}
        next={
          standing ? (
            <ProjectNextStep
              standing={standing}
              createGate={createGate}
              mayAsk={mayAsk}
              askReady={requests.data !== undefined}
              onCreate={() => setCreating(true)}
              onAsk={() => setAsking(true)}
            />
          ) : null
        }
      />
      <div
        className={cn(
          deskColumn,
          "grid gap-x-16 gap-y-12 pt-10 pb-20",
          !bare && "lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start",
        )}
      >
        <div className="min-w-0 space-y-14">
          {items ? (
            bare ? (
              <ProjectStart
                projectId={project.id}
                catalogue={catalogue}
                createGate={createGate}
                onShowAll={() => setCreating(true)}
                onMoveIn={() => setMovingIn(true)}
              />
            ) : (
              <ProjectDesigns
                designs={items}
                projectId={project.id}
                open={open}
                createGate={createGate}
                addGate={actions.addDesign}
                onCreate={() => setCreating(true)}
                onMoveIn={() => setMovingIn(true)}
                onDelete={setDeleting}
              />
            )
          ) : designs.isError ? (
            <DesignLoadError
              error={designs.error}
              onRetry={() => void designs.refetch()}
              retrying={designs.isFetching}
            />
          ) : (
            <ProjectDesignsSkeleton />
          )}
          <ProjectLibraryBlock project={project} settled={!designs.isPending} />
        </div>
        {bare ? null : (
          <aside
            aria-label="Báo giá của dự án"
            className={cn(
              asked <= 2 &&
                "lg:top-[calc(var(--header-h)+1.5rem)] [@media(min-width:64rem)_and_(min-height:52rem)]:sticky",
            )}
          >
            <ProjectQuoteSection
              project={project}
              designs={items}
              asking={asking}
              onAskingChange={setAsking}
              stateTold={project.status === "ACTIVE"}
              renderProgress={renderProgress}
              quoteStates={quoteStates}
            />
          </aside>
        )}
      </div>
      <MockReviewPanel />
      {open ? (
        <>
          <NewDesignDialog
            catalogue={pictured}
            open={creating && createGate.allowed}
            onOpenChange={setCreating}
            projectId={project.id}
          />
          <MoveIntoProjectDialog project={project} open={movingIn} onOpenChange={setMovingIn} />
        </>
      ) : null}
      <DeleteDesignDialog design={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}
