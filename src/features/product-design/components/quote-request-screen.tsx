"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { STORE_ROUTES } from "@/constants";
import { deskColumn } from "@/components/storefront/desk/desk-page";
import { Notice } from "@/components/storefront/desk/notice";
import { cn } from "@/lib/cn";
import { beId } from "@/lib/validation/primitives";

import { isDesignGone } from "../errors";
import { useProject } from "../queries";
import { FRESH_QUOTE_REQUESTS, useProjectQuoteRequests } from "../quote-request-queries";
import { ProjectMergeAsk } from "./project-merge-ask";
import { answeringQuote } from "./quote-request-status";
import { RequestCover } from "./request-cover";
import { RequestLines } from "./request-lines";
import { isPastRequest } from "./request-words";
import { RequestSlip } from "./request-slip";
import { QuoteRequestSkeleton, RequestNotFound, RequestReadError } from "./request-states";
import { useRequestActions } from "./use-request-actions";

import type { DesignProject, ProjectQuoteRequest } from "../types";

const isId = (value: string) => beId().safeParse(value).success;

/** A read to be tried again. */
interface Retry {
  onRetry: () => void;
  retrying: boolean;
}

function RequestBody({
  request,
  project,
  progress,
  stale,
  onProject,
}: {
  request: ProjectQuoteRequest;
  project: DesignProject | undefined;
  progress: ReactNode;
  stale: ReactNode;
  /** Reads the project again, where it could not be read. */
  onProject: Retry;
}) {
  const { buttons, notices, dialog, mayAsk, lacksProject } = useRequestActions(request, project);
  return (
    <div data-full="">
      <RequestCover request={request} designs={project?.designs}>
        {buttons}
      </RequestCover>
      <div className={cn(deskColumn, "space-y-12 pt-10 pb-20")}>
        <div className="grid gap-4 empty:hidden">
          {stale}
          {lacksProject ? (
            <Notice title="Chưa tải được các bản thiết kế" {...onProject}>
              Tải lại để sửa được yêu cầu này.
            </Notice>
          ) : null}
          {notices}
        </div>
        {progress}
        {request.lines.length > 0 ? (
          <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
            <RequestLines request={request} designs={project?.designs} />
            <RequestSlip request={request}>
              {request.merge ? (
                <ProjectMergeAsk projectId={request.projectId} request={request} offered={mayAsk} />
              ) : null}
            </RequestSlip>
          </div>
        ) : null}
      </div>
      {dialog}
    </div>
  );
}

/**
 * One quote request among the customer's orders: what was asked, how far it is, and what may be done with it until its
 * quote is there. From then on the quote is the page for it, where it is answered.
 */
export function QuoteRequestScreen({
  projectId: rawProjectId,
  requestId: rawRequestId,
  renderProgress,
}: {
  projectId: string;
  requestId: string;
  /** How far the request is, drawn by the page (the feature that reads it is another one). */
  renderProgress: (request: Pick<ProjectQuoteRequest, "id" | "requestedAt">) => ReactNode;
}) {
  const router = useRouter();
  const projectId = rawProjectId.toLowerCase();
  const requestId = rawRequestId.toLowerCase();
  const valid = isId(projectId) && isId(requestId);
  const requests = useProjectQuoteRequests(valid ? projectId : null, FRESH_QUOTE_REQUESTS);
  const project = useProject(projectId, valid);
  const request = requests.data?.find(({ id }) => id.toLowerCase() === requestId);
  const quoteId = request ? answeringQuote(request)?.id : undefined;
  useEffect(() => {
    // In the place of this page: Back leads to where the customer came from, not here and forward again.
    if (quoteId) router.replace(STORE_ROUTES.account.quotes.detail(quoteId));
  }, [quoteId, router]);

  if (!valid || (!request && isDesignGone(requests.error))) return <RequestNotFound />;
  const retry: Retry = { onRetry: () => void requests.refetch(), retrying: requests.isFetching };
  if (!request && requests.isError) return <RequestReadError error={requests.error} {...retry} />;
  // A list read before this page was opened may not have it yet: it is known only once read from here.
  if (requests.data && !request && requests.isFetchedAfterMount) return <RequestNotFound />;
  // Its goods are drawn as the project has them: waited for, so the pictures do not change under the reader's eyes.
  if (!request || quoteId || project.isPending) return <QuoteRequestSkeleton />;
  return (
    <RequestBody
      request={request}
      project={project.data}
      progress={isPastRequest(request) ? null : renderProgress(request)}
      onProject={{ onRetry: () => void project.refetch(), retrying: project.isFetching }}
      stale={
        requests.isError ? (
          <Notice title="Chưa cập nhật được yêu cầu" {...retry}>
            Nội dung dưới đây có thể đã cũ.
          </Notice>
        ) : null
      }
    />
  );
}
