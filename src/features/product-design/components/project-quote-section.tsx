"use client";

import { useState, type ReactNode } from "react";

import { Notice } from "@/components/storefront/desk/notice";
import { Button } from "@/components/ui/button";
import { quoteProgressAnchor } from "@/constants/quote-request-progress-text";
import { useAddressAnchor } from "@/hooks/use-address-anchor";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { isPendingMergeAsk } from "@/lib/domain/quote-merge-ask";
import { formatNumber } from "@/lib/format";

import {
  openQuoteRequest,
  useProjectQuoteRequests,
  visibleQuoteRequests,
} from "../quote-request-queries";
import { reservedQuoteDesignIds } from "../quote-request-rules";
import { EarlierQuotes, type QuoteStates } from "./earlier-quotes";
import { ProjectMergeAsk } from "./project-merge-ask";
import { ProjectQuoteDialog } from "./project-quote-dialog";
import { useProjectQuoteWithdraw } from "./project-quote-withdraw";
import { RequestSkeleton } from "./project-screen-states";
import { ANSWERED, answeringQuote } from "./quote-request-status";
import { RequestBlank } from "./request-blank";
import { PastRequests, RequestPaper, RequestSheet } from "./request-paper";

import type { Design, DesignProject, ProjectQuoteRequest } from "../types";

/** Ended without a quote: dropped by us, or withdrawn by the customer. */
const isPast = (request: ProjectQuoteRequest) =>
  request.status === "CLOSED" && !ANSWERED.has(request.closedOutcome ?? "");

/**
 * Those that keep a paper of their own: what we are still at, the newest quote, any quote that waits for the customer,
 * and the request a link led to. A project of many orders would otherwise be papers without an end.
 */
function onPaper(
  live: readonly ProjectQuoteRequest[],
  states: QuoteStates | undefined,
  pointed: string,
) {
  const newest = live.find((request) => answeringQuote(request));
  return live.filter((request) => {
    const quote = answeringQuote(request);
    return (
      !quote ||
      request === newest ||
      states?.get(quote.id)?.waits ||
      pointed === quoteProgressAnchor(request.id)
    );
  });
}

type SectionProps = {
  project: DesignProject;
  /** Undefined while the designs are read. */
  designs: readonly Design[] | undefined;
  /** The ask dialog is open; the page's cover opens it too. Its own state when not given. */
  asking?: boolean | undefined;
  onAskingChange?: ((open: boolean) => void) | undefined;
  /** The page's cover says where the first request stands. */
  stateTold?: boolean | undefined;
  /** How far a request is, drawn by the page (the feature that reads it is another one). */
  renderProgress?: ((requestId: string) => ReactNode) | undefined;
  /** Where the project's quotes stand; none where that cannot be read. */
  quoteStates?: QuoteStates | "reading" | undefined;
};

/** One request on its paper, with what the customer may still do with it. */
function LiveRequest({
  project,
  designs,
  request,
  stateTold,
  offered,
  freeCount,
  onAskMore,
  progress,
}: {
  project: DesignProject;
  designs: readonly Design[] | undefined;
  request: ProjectQuoteRequest;
  stateTold: boolean;
  /** The customer may change the project's requests, and they are read. */
  offered: boolean;
  /** Approved designs no request holds: what `onAskMore` asks for. */
  freeCount: number;
  onAskMore: (() => void) | null;
  progress: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  // A merge ask waiting for us is open, yet no design joins or edits it here (flow audit §4.1).
  const merging = isPendingMergeAsk(request);
  const open = request.status === "OPEN" && !merging ? request : null;
  const withdraw = useProjectQuoteWithdraw(project, open);
  const buttons =
    offered && !merging && (open || onAskMore) ? (
      <>
        {open ? (
          // An open request is changed, never doubled.
          <Button type="button" variant="outline" onClick={() => setEditing(true)}>
            Sửa yêu cầu
          </Button>
        ) : null}
        {onAskMore ? (
          <Button type="button" variant="outline" onClick={onAskMore}>
            Xin báo giá {formatNumber(freeCount)} bản còn lại
          </Button>
        ) : null}
        {withdraw.button}
      </>
    ) : null;
  return (
    <>
      <RequestPaper
        request={request}
        designs={designs}
        stateTold={stateTold}
        merge={
          request.merge ? (
            <ProjectMergeAsk projectId={request.projectId} request={request} offered={offered} />
          ) : null
        }
        progress={progress}
        notices={withdraw.notices}
        actions={buttons}
      />
      {offered ? (
        <ProjectQuoteDialog
          mode="edit"
          project={project}
          designs={designs ?? []}
          current={open}
          open={editing}
          onOpenChange={setEditing}
        />
      ) : null}
    </>
  );
}

/**
 * What is asked of us for the project, each request on a paper of its own (one per delivery address, flow audit §5.2),
 * the quotes given before in a list; the form still to fill in when nothing is asked. On a project at work the cover
 * holds the ask for more designs; a closed one has none there, so its paper does.
 */
export function ProjectQuoteSection({
  project,
  designs,
  asking,
  onAskingChange,
  stateTold = false,
  renderProgress,
  quoteStates,
}: SectionProps) {
  const requests = useProjectQuoteRequests(project.id);
  const mayAsk = useHasPermission(PERM.designQuoteRequest);
  const pointed = useAddressAnchor();
  const [askingOwn, setAskingOwn] = useState(false);
  const setAsking = onAskingChange ?? setAskingOwn;
  // Until the requests are read an ask cannot tell a new request from the open one: nothing is offered. Once they are,
  // the papers stay whatever a later refresh does, or a form open over them would go with them.
  const offered = mayAsk && requests.data !== undefined;
  const visible = visibleQuoteRequests(requests.data);
  const live = visible.filter((request) => !isPast(request));
  const states = quoteStates === "reading" ? undefined : quoteStates;
  const papers = onPaper(live, states, pointed);
  const reserved = reservedQuoteDesignIds(requests.data);
  const free = (designs ?? []).filter(
    (design) => design.status === "APPROVED" && !reserved.has(design.id),
  );
  const asksHere = project.status !== "ACTIVE" || !onAskingChange;
  const askMore = asksHere && free.length > 0 ? () => setAsking(true) : null;

  if (!requests.data) {
    if (!requests.isError) return <RequestSkeleton />;
    return (
      <RequestSheet id="project-quote-unread" title="Yêu cầu báo giá">
        <Notice
          urgent
          className="mt-3"
          onRetry={() => void requests.refetch()}
          retrying={requests.isFetching}
        >
          Chưa tải được yêu cầu của dự án này.
        </Notice>
      </RequestSheet>
    );
  }
  const mergeOf = (request: ProjectQuoteRequest) =>
    request.merge ? (
      <ProjectMergeAsk projectId={request.projectId} request={request} offered={offered} />
    ) : null;
  return (
    <div className="grid gap-8">
      {requests.isError ? (
        <Notice
          urgent
          title="Chưa tải lại được yêu cầu"
          onRetry={() => void requests.refetch()}
          retrying={requests.isFetching}
        >
          Nội dung dưới đây có thể đã cũ.
        </Notice>
      ) : null}
      {papers.map((request, index) => (
        <LiveRequest
          key={request.id}
          project={project}
          designs={designs}
          request={request}
          stateTold={stateTold && index === 0}
          offered={offered}
          freeCount={free.length}
          onAskMore={index === 0 ? askMore : null}
          progress={renderProgress?.(request.id)}
        />
      ))}
      {live.length === 0 && offered && designs?.length ? (
        <RequestBlank
          designs={free.length > 0 ? free : designs}
          ready={free.length > 0}
          onFill={() => setAsking(true)}
        />
      ) : null}
      {/* Held back until each one's state is known: one that waits for the customer has a paper above, not a line here. */}
      {quoteStates === "reading" ? null : (
        <EarlierQuotes
          requests={live.filter((request) => !papers.includes(request))}
          states={states}
        />
      )}
      <PastRequests requests={visible.filter(isPast)} mergeOf={mergeOf} />
      {offered ? (
        <ProjectQuoteDialog
          mode="add"
          project={project}
          designs={designs ?? []}
          current={openQuoteRequest(requests.data)}
          open={asking ?? askingOwn}
          onOpenChange={setAsking}
        />
      ) : null}
    </div>
  );
}
