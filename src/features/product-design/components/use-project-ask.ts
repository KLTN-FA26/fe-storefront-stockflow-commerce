"use client";

import { useState } from "react";

import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";

import { openQuoteRequest, useProjectQuoteRequests } from "../quote-request-queries";

import type { Design, DesignProject } from "../types";
import type { ProjectQuoteFormProps } from "./use-project-quote-form";

type Ask = { design?: string | undefined };

/**
 * Asking a quote from the project's page: its requests, which tell what may be asked, and the dialog that asks. Until
 * they are read an ask cannot tell a new request from the open one, so nothing is offered; once they are, the dialog
 * stays whatever a later refresh does, or a form half filled in would go with it.
 */
export function useProjectAsk(project: DesignProject, atOnce: Ask | null) {
  const requests = useProjectQuoteRequests(project.id);
  const mayAsk = useHasPermission(PERM.designQuoteRequest);
  const [asking, setAsking] = useState(atOnce);
  const offered = mayAsk && requests.data !== undefined;
  const dialog: (Omit<ProjectQuoteFormProps, "designs"> & DialogState) | null = offered
    ? {
        mode: "add",
        project,
        current: openQuoteRequest(requests.data),
        start: asking?.design,
        open: asking !== null,
        onOpenChange: (open) => setAsking(open ? {} : null),
      }
    : null;
  return {
    requests,
    /** Asks for one design; null for an account that may not, or while it is not known what may be asked. */
    onAsk: offered ? (design: Design) => setAsking({ design: design.id }) : null,
    dialog,
  };
}

interface DialogState {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}
