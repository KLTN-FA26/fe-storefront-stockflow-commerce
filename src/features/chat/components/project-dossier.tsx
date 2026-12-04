"use client";

import { useState } from "react";

import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from "@/components/ui/sheet";

import { useProjectDossier } from "../project-dossier-api";

import { LoadError } from "./chat-states";
import { ProjectDossierDocuments } from "./project-dossier-documents";

export function ProjectDossier({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const permitted = useHasPermission(PERM.chatRead);
  const query = useProjectDossier(projectId, open && permitted);
  const data = query.data;
  if (!permitted) return null;
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" className="min-h-11">
          {P.dossier}
        </Button>
      </SheetTrigger>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{P.dossier}</SheetTitle>
          <SheetDescription>{data?.project.name ?? P.loading}</SheetDescription>
        </SheetHeader>
        <div className="space-y-6 p-4">
          {query.isPending ? (
            <p role="status">{P.loading}</p>
          ) : query.error ? (
            <LoadError title={P.error} error={query.error} onRetry={() => void query.refetch()} />
          ) : data ? (
            <ProjectDossierDocuments data={data} onNavigate={() => setOpen(false)} />
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
