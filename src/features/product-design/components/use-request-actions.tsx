"use client";

import Link from "next/link";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { cn } from "@/lib/cn";
import { isPendingMergeAsk } from "@/lib/domain/quote-merge-ask";

import { ProjectQuoteDialog } from "./project-quote-dialog";
import { useProjectQuoteWithdraw } from "./project-quote-withdraw";
import { isPastRequest } from "./request-words";

import type { DesignProject, ProjectQuoteRequest } from "../types";

/** The designs an ask may name (`mayJoinProjectQuote`): with none, a new request would ask for nothing. */
const hasApproved = ({ designs }: DesignProject) =>
  designs.some(({ status }) => status === "APPROVED");

/** What may be done with a request: changed or withdrawn while it is open, talked about, asked anew once it closed. */
export function useRequestActions(
  request: ProjectQuoteRequest,
  project: DesignProject | undefined,
) {
  const [editing, setEditing] = useState(false);
  const mayAsk = useHasPermission(PERM.designQuoteRequest);
  const mayChat = useHasPermission(PERM.chatCreate);
  const merging = isPendingMergeAsk(request);
  // A merge ask waiting for us is open, yet nothing in it is changed here (flow audit §4.1).
  const open = mayAsk && request.status === "OPEN" && !merging ? request : null;
  const withdraw = useProjectQuoteWithdraw(
    { id: request.projectId, name: request.projectName },
    open,
  );
  const joins = merging && request.merge?.quoteNumber ? request.merge : null;
  return {
    notices: withdraw.notices,
    buttons: (
      <>
        {joins ? (
          <Link
            href={STORE_ROUTES.account.quotes.detail(joins.quoteId)}
            className={cta({ size: "screen", look: "outline" })}
          >
            Xem báo giá {joins.quoteNumber}
          </Link>
        ) : null}
        {open && project ? (
          <button
            type="button"
            className={cn(cta({ size: "screen", look: "outline" }), "cursor-pointer")}
            onClick={() => setEditing(true)}
          >
            Sửa yêu cầu
          </button>
        ) : null}
        {mayAsk && isPastRequest(request) && (!project || hasApproved(project)) ? (
          <Link
            href={STORE_ROUTES.design.projectQuote(request.projectId)}
            className={cta({ size: "screen" })}
          >
            Gửi yêu cầu mới
          </Link>
        ) : null}
        {mayChat ? (
          <Link
            href={STORE_ROUTES.chat.about("DESIGN_PROJECT", request.projectId)}
            className={cta({ size: "screen", look: "outline" })}
          >
            Nhắn về yêu cầu này
          </Link>
        ) : null}
        {withdraw.button}
      </>
    ),
    // Stays while it is open: closed meanwhile (we began the quote), the request is not to be changed, and it says so.
    dialog:
      project && (open || editing) ? (
        <ProjectQuoteDialog
          mode="edit"
          project={project}
          designs={project.designs}
          current={open}
          open={editing}
          onOpenChange={setEditing}
        />
      ) : null,
    /** The customer may take a merge ask back. */
    mayAsk,
    /** It would be changed here, had its project's designs been read. */
    lacksProject: open !== null && !project,
  };
}
