"use client";

import { Fragment, useState } from "react";

import { CHAT_PROJECT_LABELS as P, CHAT_QUOTE_PROJECTS_PAGE } from "@/constants/chat-project";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { Notice } from "@/components/storefront/desk/notice";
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
import { designPanes, goodsOf, inShowOrder } from "./project-goods";
import { useDialogFocus } from "./use-dialog-focus";
import { useShownDesigns } from "./use-shown-designs";

import type { ProjectSummary } from "../types";

/** A project to ask a quote over, told by its goods and its name; the whole row chooses it. */
function ProjectRow({ project, onChoose }: { project: ProjectSummary; onChoose: () => void }) {
  const { ref, designs } = useShownDesigns<HTMLLIElement>(project);
  const first = designs.data ? inShowOrder(designs.data)[0] : undefined;
  return (
    <li ref={ref}>
      <button
        type="button"
        onClick={onChoose}
        className="hover:bg-bg-subtle grid w-full cursor-pointer grid-cols-[5.5rem_minmax(0,1fr)] items-center gap-4 rounded-[var(--r-sm)] p-2 text-left transition-colors focus-visible:-outline-offset-2"
      >
        <span className={cn("block h-18", designPanes)}>
          <GoodsPicture
            {...(first ? goodsOf(first) : { said: [] })}
            pending={!first}
            sizes="6rem"
            className="h-full rounded-[var(--r-sm)]"
          />
        </span>
        <span className="min-w-0">
          <span className="text-support line-clamp-2 font-semibold break-words">
            {project.name}
          </span>
          <span className="text-note text-ink-secondary block tabular-nums">
            {project.approvedCount === undefined
              ? `${formatNumber(project.designCount)} bản thiết kế`
              : `${formatNumber(project.approvedCount)} bản đã duyệt`}
          </span>
        </span>
      </button>
    </li>
  );
}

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
  const focus = useDialogFocus({ waiting: true });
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
        <DialogContent className="sm:max-w-md" {...focus}>
          <DialogHeader>
            <DialogTitle>{P.chooseProject}</DialogTitle>
            <DialogDescription>
              Báo giá được lập cho các bản đã duyệt trong dự án.
            </DialogDescription>
          </DialogHeader>
          {list.isPending ? (
            <div
              role="status"
              aria-label="Đang tải danh sách dự án"
              className="grid animate-pulse gap-4 p-2 motion-reduce:animate-none"
            >
              {[0, 1, 2].map((index) => (
                <span key={index} className="bg-bg-muted h-18 rounded-[var(--r-sm)]" />
              ))}
            </div>
          ) : list.error && !list.data ? (
            <Notice
              urgent
              retryLabel={P.retry}
              retrying={list.isFetching}
              onRetry={() => void list.refetch()}
            >
              Chưa tải được danh sách dự án.
            </Notice>
          ) : projects.length === 0 ? (
            <p className="text-support text-ink-secondary">{P.noProjects}</p>
          ) : (
            <ul className="-mx-2 max-h-[60dvh] overflow-y-auto">
              {projects.map((project) => (
                <ProjectRow
                  key={project.id}
                  project={project}
                  onChoose={() => choose(project.id)}
                />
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
