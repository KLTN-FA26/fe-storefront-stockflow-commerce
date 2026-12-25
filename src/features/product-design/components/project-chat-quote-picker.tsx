"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { CHAT_PROJECT_QUERY_ROOT, CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { Notice } from "@/components/storefront/desk/notice";
import { Button } from "@/components/ui/button";

import { approvedProjectDesigns } from "../project-chat-selectors";
import { useProject } from "../project-queries";

import { ProjectQuoteDialog } from "./project-quote-dialog";

interface ProjectChatQuotePickerProps {
  projectId: string;
  /** The project conversation the picker is in: the request names it (BE uses it on a merge ask). */
  conversationId?: string | undefined;
  /**
   * The general conversation's entry, once its project is chosen: no button of its own - the form
   * opens as soon as the project's designs are read - and the caller hears when it closes or sends.
   */
  chosen?: { onClose: () => void; onSent: () => void } | undefined;
}

/** "Yêu cầu báo giá" in a project's conversation: the project's approved designs, in its quote form. */
export function ProjectChatQuotePicker({
  projectId,
  conversationId,
  chosen,
}: ProjectChatQuotePickerProps) {
  const permitted = useHasPermission(PERM.designQuoteRequest);
  const [open, setOpen] = useState(Boolean(chosen));
  const client = useQueryClient();
  const project = useProject(projectId);
  const designs = approvedProjectDesigns(project.data?.designs);
  if (!permitted) return null;
  return (
    <>
      {chosen ? null : (
        <Button
          variant="outline"
          className="min-h-11"
          aria-busy={project.isPending}
          disabled={!project.data || designs.length === 0}
          onClick={() => setOpen(true)}
        >
          {P.quoteRequest}
        </Button>
      )}
      {project.error ? (
        <Notice
          urgent
          retryLabel={P.retry}
          retrying={project.isFetching}
          onRetry={() => void project.refetch()}
        >
          Chưa tải được các bản thiết kế của dự án.
        </Notice>
      ) : null}
      {project.data && designs.length === 0 ? (
        <p className="text-note text-ink-secondary">{P.noDesigns}</p>
      ) : null}
      {open && project.data && designs.length > 0 ? (
        <ProjectQuoteDialog
          open={open}
          onOpenChange={(value) => {
            setOpen(value);
            if (!value) {
              void client.invalidateQueries({ queryKey: CHAT_PROJECT_QUERY_ROOT });
              chosen?.onClose();
            }
          }}
          project={project.data}
          mode="add"
          redirectToChat={false}
          onSent={chosen?.onSent}
          conversationId={conversationId}
          designs={designs}
          current={null}
        />
      ) : null}
    </>
  );
}
