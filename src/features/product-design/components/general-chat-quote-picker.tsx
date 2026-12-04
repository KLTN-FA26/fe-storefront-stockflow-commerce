"use client";

import { Fragment, useState } from "react";

import { CHAT_PROJECT_LABELS as P, CHAT_QUOTE_PROJECTS_PAGE } from "@/constants/chat-project";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { Alert, Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { quotableProjects } from "../project-chat-selectors";
import { useProjects } from "../project-queries";

import { ProjectChatQuotePicker } from "./project-chat-quote-picker";

/**
 * "Yêu cầu báo giá" in the general conversation: a quote is asked over a project (BE since
 * 2026-12-01), so the project is chosen first - every design project of the customer with an
 * approved design, with a conversation of its own or not (the BE opens it with the request's card) -
 * then the project's own quote picker opens. `onSent` names the project the request went to.
 */
export function GeneralChatQuotePicker({ onSent }: { onSent: (projectId: string) => void }) {
  const permitted = useHasPermission(PERM.designQuoteRequest);
  const [choosing, setChoosing] = useState(false);
  const [projectId, setProjectId] = useState<string | null>(null);
  const list = useProjects(CHAT_QUOTE_PROJECTS_PAGE);
  const projects = quotableProjects(list.data?.items);
  if (!permitted) return null;
  const choose = (id: string) => {
    setChoosing(false);
    setProjectId(id);
  };
  return (
    <>
      <Button variant="outline" className="min-h-11" onClick={() => setChoosing(true)}>
        {P.quoteRequest}
      </Button>
      <Dialog open={choosing} onOpenChange={setChoosing}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{P.chooseProject}</DialogTitle>
            <DialogDescription>{P.chooseProjectHint}</DialogDescription>
          </DialogHeader>
          {list.isPending ? (
            <Skeleton className="h-24 w-full rounded-[var(--r-md)]" />
          ) : list.error && !list.data ? (
            <Alert tone="warning" title={P.projectsError}>
              <Button variant="ghost" onClick={() => void list.refetch()}>
                {P.retry}
              </Button>
            </Alert>
          ) : projects.length === 0 ? (
            <p className="text-ink-secondary text-sm">{P.noProjects}</p>
          ) : (
            <ul className="max-h-[60dvh] space-y-2 overflow-y-auto">
              {projects.map((project) => (
                <li key={project.id}>
                  <Button
                    variant="outline"
                    className="min-h-11 w-full justify-start"
                    onClick={() => choose(project.id)}
                  >
                    {project.name}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
      {projectId ? (
        // Keyed: another project chosen starts its picker afresh.
        <Fragment key={projectId}>
          <ProjectChatQuotePicker
            projectId={projectId}
            chosen={{ onClose: () => setProjectId(null), onSent: () => onSent(projectId) }}
          />
        </Fragment>
      ) : null}
    </>
  );
}
