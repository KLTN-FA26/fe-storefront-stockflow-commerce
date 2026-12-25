"use client";

import { useState } from "react";
import { FileText } from "lucide-react";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { Button } from "@/components/ui/button";

import { approvedProjectDesigns } from "../project-chat-selectors";
import { useProject } from "../project-queries";

import { ProjectQuoteDialog } from "./project-quote-dialog";
import type { QuotePrefill } from "./use-project-quote-form";

/**
 * "Đặt lại" for one project: the project's quote form, opened with the old order's designs, cartons, address and
 * number of deliveries already filled in (HOP-DONG-API-B §B6). It sends through the same `quote-request-lines` as the
 * project page; the customer edits anything before sending. Stays on the page after sending, so the next project of
 * the order can be sent.
 */
export function ReorderProjectQuote({
  projectId,
  prefill,
  current,
  onSent,
}: {
  projectId: string;
  prefill: QuotePrefill;
  current: boolean;
  onSent: () => void;
}) {
  const permitted = useHasPermission(PERM.designQuoteRequest);
  const [open, setOpen] = useState(false);
  const project = useProject(projectId);
  const designs = approvedProjectDesigns(project.data?.designs);
  if (!permitted) return null;
  return (
    <>
      <Button
        type="button"
        variant={current ? "default" : "outline"}
        className="min-h-11 rounded-[var(--r-md)] px-4"
        aria-busy={project.isPending}
        disabled={!project.data || designs.length === 0}
        onClick={() => setOpen(true)}
      >
        <FileText aria-hidden className="mr-2 size-4" />
        Xem và gửi yêu cầu báo giá
      </Button>
      {project.data && designs.length === 0 ? (
        <p className="text-ink-secondary text-sm">Dự án chưa có thiết kế đã duyệt.</p>
      ) : null}
      {project.error ? (
        <p className="text-danger-ink text-sm">Chưa đọc được dự án. Tải lại trang để thử lại.</p>
      ) : null}
      {open && project.data ? (
        <ProjectQuoteDialog
          open={open}
          onOpenChange={setOpen}
          project={project.data}
          mode="add"
          redirectToChat={false}
          onSent={onSent}
          designs={designs}
          current={null}
          prefill={prefill}
        />
      ) : null}
    </>
  );
}
