"use client";

import { useMemo, useState } from "react";

import { deskColumn } from "@/components/storefront/desk/desk-page";
import { Notice } from "@/components/storefront/desk/notice";

import { projectActions, type Gate, type ProjectActions } from "../project-rules";
import { DeleteDesignDialog } from "./delete-design-dialog";
import { DesignLoadError } from "./design-list-states";
import { MockReviewPanel } from "./mock-review-panel";
import { MoveIntoProjectDialog } from "./move-into-project-dialog";
import { NewDesignDialog, type DesignableCatalogue } from "./new-design-dialog";
import { ProjectCover } from "./project-cover";
import { ProjectDesigns, ProjectDesignsSkeleton } from "./project-designs";
import { withPictures } from "./project-goods";
import { ProjectLibrary } from "./project-library";
import { ProjectQuoteDialog } from "./project-quote-dialog";
import { ProjectStart } from "./project-start";
import { ProjectTabs, useProjectView } from "./project-tabs";
import { useCreateGate } from "./use-create-gate";
import { useProjectAsk } from "./use-project-ask";

import type { useProjectDesigns } from "../queries";
import type { Design, DesignProject } from "../types";
import type { QuoteStates } from "./design-quote";

/** Until the designs are read nothing can be asked of the project: every gate is shut. */
const WAITING: Gate = { allowed: false };
const WAITING_ACTIONS: ProjectActions = {
  createDesign: WAITING,
  addDesign: WAITING,
  archive: WAITING,
  submitSet: WAITING,
};

/** What the page was opened to do at once: ask a quote (K3), for one design when it is named, or pick a product. */
export type ProjectAsk = { what: "quote"; design?: string | undefined } | { what: "design" };

/**
 * A project is where its products are drawn: its designs, and the pictures and texts they are drawn with. What was asked
 * and quoted for them is followed among the orders: from here one asks, and goes there.
 */
export function ProjectBody({
  project,
  designs,
  catalogue,
  ask,
  quoteStates,
}: {
  project: DesignProject;
  designs: ReturnType<typeof useProjectDesigns>;
  catalogue: DesignableCatalogue;
  ask?: ProjectAsk | undefined;
  quoteStates?: QuoteStates | "reading" | undefined;
}) {
  const [view, setView] = useProjectView();
  const [creating, setCreating] = useState(ask?.what === "design");
  const [movingIn, setMovingIn] = useState(false);
  const [deleting, setDeleting] = useState<Design | null>(null);
  const pictured = useMemo(() => withPictures(catalogue), [catalogue]);
  const items = designs.data;
  const quotes = useProjectAsk(project, ask?.what === "quote" ? ask : null);
  const open = project.status === "ACTIVE";
  const actions = items ? projectActions(project, items) : WAITING_ACTIONS;
  const createGate = useCreateGate(actions);
  const bare = open && items?.length === 0;
  const { requests } = quotes;

  return (
    <div data-full="">
      <ProjectCover
        project={project}
        bare={bare}
        createGate={createGate}
        moveGate={actions.addDesign}
        closeGate={actions.archive}
        onCreate={() => setCreating(true)}
        onMoveIn={() => setMovingIn(true)}
        tabs={<ProjectTabs view={view} onView={(next) => void setView(next)} />}
      />
      <div className={`${deskColumn} space-y-8 pt-8 pb-20`}>
        {view === "library" ? (
          <ProjectLibrary project={project} />
        ) : !items ? (
          designs.isError ? (
            <DesignLoadError
              error={designs.error}
              onRetry={() => void designs.refetch()}
              retrying={designs.isFetching}
            />
          ) : (
            <ProjectDesignsSkeleton />
          )
        ) : bare ? (
          <ProjectStart
            projectId={project.id}
            catalogue={catalogue}
            createGate={createGate}
            onShowAll={() => setCreating(true)}
            onMoveIn={() => setMovingIn(true)}
          />
        ) : (
          <>
            {requests.isError && items.some(({ status }) => status === "APPROVED") ? (
              <Notice
                urgent
                title="Chưa tải được tình trạng báo giá"
                onRetry={() => void requests.refetch()}
                retrying={requests.isFetching}
              >
                {requests.data
                  ? "Các bản đã duyệt có thể đang hiện thông tin báo giá cũ."
                  : "Vì vậy các bản đã duyệt chưa có nút xin báo giá."}
              </Notice>
            ) : null}
            <ProjectDesigns
              designs={items}
              projectId={project.id}
              open={open}
              requests={requests.data ?? (requests.isError ? null : undefined)}
              quoteStates={quoteStates}
              onAsk={quotes.onAsk}
              onDelete={setDeleting}
            />
          </>
        )}
      </div>
      <MockReviewPanel />
      {items && quotes.dialog ? <ProjectQuoteDialog designs={items} {...quotes.dialog} /> : null}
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
