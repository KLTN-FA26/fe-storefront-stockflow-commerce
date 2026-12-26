"use client";

import { CopyPlus, Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { describeDesignError } from "../../errors";
import { allowedActions } from "../../lifecycle";
import { useCreateRevision } from "../../mutations";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import { useStudio } from "./studio-context";
import { SubmitPickerDialog } from "./submit-picker-dialog";
import { isStored } from "./use-autosave";

const BUTTON = "min-h-11 min-w-11 shrink-0 rounded-[var(--r-md)] px-3 sm:px-4";

/** The action's words: read out everywhere, shown from `sm` (a narrow header keeps the icon). */
const ActionLabel = ({ children }: { children: string }) => (
  <span className="sr-only sm:not-sr-only sm:ml-1.5">{children}</span>
);

/**
 * "Tạo bản sửa" (docs 12 §4.7, BR-12): a new DRAFT from the approved design, opened at once. A
 * refusal (the 50-draft limit, B37) is said in a small dialog.
 */
function CreateRevision() {
  const { design, announce } = useStudio();
  const { push } = useRouter();
  const revision = useCreateRevision();
  return (
    <>
      {/* Outline: on an approved design "Thêm vào yêu cầu báo giá của dự án" is the page's primary button. */}
      <Button
        type="button"
        variant="outline"
        className={BUTTON}
        disabled={revision.isPending}
        onClick={() =>
          revision.mutate(design.id, {
            onSuccess: (draft) => {
              announce(STUDIO_ANNOUNCEMENTS.revisionCreated);
              push(STORE_ROUTES.design.detail(draft.id));
            },
          })
        }
      >
        {revision.isPending ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          <CopyPlus aria-hidden className="size-4" />
        )}
        <ActionLabel>Tạo bản sửa</ActionLabel>
      </Button>
      <Dialog open={revision.isError} onOpenChange={(open) => !open && revision.reset()}>
        <DialogContent className="bg-bg-surface text-ink-primary rounded-[var(--r-xl)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Chưa tạo được bản sửa</DialogTitle>
            <DialogDescription>
              {revision.error ? describeDesignError(revision.error) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-border-default bg-bg-subtle">
            <Button
              type="button"
              className="min-h-11 rounded-[var(--r-md)] px-4"
              onClick={() => revision.reset()}
            >
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Why the studio cannot open the submission now; null when it can. */
const NOT_SAVED = "Chưa lưu được bản thiết kế. Lưu lại (Ctrl+S) rồi bấm Gửi duyệt.";
const NO_PROJECT = "Bản thiết kế chưa thuộc dự án nào nên chưa gửi duyệt được.";

/**
 * "Gửi duyệt" (docs 12 §4.3, BR-19, owner decision 2026-12-01): a design is submitted only through
 * its project, even alone. It opens a dialog of the project's drafts to tick; on confirming, what
 * is pending is saved first, then the same dialog checks, draws and sends the chosen drafts
 * (`SubmitSetDialogRun`, the run of `submit-set-*`).
 */
function SubmitThroughProject() {
  const { design, autosave, fonts, oneInkFiles } = useStudio();
  const [opening, setOpening] = useState(false);
  const [picking, setPicking] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const projectId = design.projectId;

  /** What is pending is saved before the run reads the design; refused (and said) when it cannot be. */
  async function save(): Promise<boolean> {
    setOpening(true);
    // An image whose file cannot be made now is refused by the run's own checks, which name it.
    await oneInkFiles.settle();
    await autosave.flush();
    setOpening(false);
    if (isStored(autosave.latestState())) return true;
    setPicking(false);
    setRefusal(NOT_SAVED);
    return false;
  }

  return (
    <>
      <Button
        type="button"
        className={BUTTON}
        disabled={opening || !projectId}
        title={projectId ? undefined : NO_PROJECT}
        onClick={() => setPicking(true)}
      >
        {opening ? (
          <Loader2 aria-hidden className="size-4 animate-spin" />
        ) : (
          <Send aria-hidden className="size-4" />
        )}
        <ActionLabel>Gửi duyệt</ActionLabel>
      </Button>
      {projectId ? (
        <SubmitPickerDialog
          projectId={projectId}
          currentId={design.id}
          open={picking}
          onOpenChange={setPicking}
          onStart={save}
          busy={opening}
          fonts={fonts}
        />
      ) : null}
      <Dialog open={refusal !== null} onOpenChange={(next) => !next && setRefusal(null)}>
        <DialogContent className="bg-bg-surface text-ink-primary rounded-[var(--r-xl)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Chưa gửi duyệt được</DialogTitle>
            <DialogDescription>{refusal}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-border-default bg-bg-subtle">
            <Button
              type="button"
              className="min-h-11 rounded-[var(--r-md)] px-4"
              onClick={() => setRefusal(null)}
            >
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * The header's primary lifecycle action, from `allowedActions` (spec §6.4): "Gửi duyệt" for a
 * DRAFT (through its project), "Tạo bản sửa" for an APPROVED design, nothing while it is reviewed.
 */
export function PrimaryAction() {
  const actions = allowedActions(useStudio().design);
  if (actions.includes("submit")) return <SubmitThroughProject />;
  if (actions.includes("createRevision")) return <CreateRevision />;
  return null;
}
