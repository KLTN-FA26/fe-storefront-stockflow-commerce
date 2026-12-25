"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect, useRef, useState } from "react";

import { Notice } from "@/components/storefront/desk/notice";
import { Button } from "@/components/ui/button";

import { describeProjectError } from "../errors";
import { useDeleteLibraryItem } from "../library-mutations";
import { libraryActions } from "../library-rules";
import { useProjectLibrary } from "../queries";
import { AskFirstDialog } from "./ask-first-dialog";
import { LibraryImages, LibrarySkeleton, LibraryTexts } from "./project-library-panels";

import type { DesignProject, LibraryImage, LibraryItem, LibraryText } from "../types";

/** Open or not is in the address (`?view=library`), so a reload or a shared link keeps it. */
const viewParam = parseAsStringLiteral(["designs", "library"]).withDefault("designs");

/** The project's own pictures and texts, under its designs: rarely needed here, so closed until asked for. */
export function ProjectLibraryBlock({
  project,
  settled,
}: {
  project: DesignProject;
  /** What stands above has its height: a link to the library can be brought to it. */
  settled: boolean;
}) {
  const [view, setView] = useQueryState("view", viewParam);
  const open = view === "library";
  const [linked] = useState(open);
  const block = useRef<HTMLElement>(null);
  useEffect(() => {
    if (linked && settled) block.current?.scrollIntoView({ block: "start" });
  }, [linked, settled]);
  return (
    <section
      ref={block}
      aria-labelledby="project-library-title"
      className="border-border-strong scroll-mt-[calc(var(--header-h)+1.5rem)] border-t pt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <div>
          <h2 id="project-library-title" className="text-sub font-semibold">
            Thư viện dự án
          </h2>
          <p className="text-support text-ink-secondary">
            Ảnh và mẫu chữ dùng chung cho mọi bản trong dự án.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          aria-controls="project-library"
          onClick={() => void setView(open ? null : "library")}
        >
          {open ? "Thu gọn" : "Mở thư viện"}
        </Button>
      </div>
      {open ? (
        <div id="project-library" className="mt-8">
          <ProjectLibrary project={project} />
        </div>
      ) : null}
    </section>
  );
}

/**
 * The project's library (spec 2026-11-12 §5): its images (upload, n/30, delete with a confirmation) and the saved text
 * styles (deleted here, made only in the design tool). A closed project's library is read-only (`libraryActions`).
 * Deleting never touches the designs that used an item (docs 12 BR-18), and the confirmation says so.
 */
export function ProjectLibrary({ project }: { project: DesignProject }) {
  const library = useProjectLibrary(project.id);
  const remove = useDeleteLibraryItem(project.id);
  const [removing, setRemoving] = useState<LibraryItem | null>(null);
  const items = library.data;
  if (!items) {
    return library.isError ? (
      <Notice
        urgent
        title="Chưa tải được thư viện"
        onRetry={() => void library.refetch()}
        retrying={library.isFetching}
      >
        {describeProjectError(library.error)}
      </Notice>
    ) : (
      <LibrarySkeleton />
    );
  }
  const gates = libraryActions(project, items);
  const askRemove = (item: LibraryItem) => {
    remove.reset();
    setRemoving(item);
  };
  return (
    <div className="space-y-12">
      <LibraryImages
        projectId={project.id}
        images={items.filter((item): item is LibraryImage => item.kind === "IMAGE")}
        addGate={gates.addImage}
        removeGate={gates.remove}
        onRemove={askRemove}
      />
      <LibraryTexts
        texts={items.filter((item): item is LibraryText => item.kind === "TEXT")}
        removeGate={gates.remove}
        onRemove={askRemove}
      />
      {remove.isError ? (
        <p role="alert" className="text-support text-danger-ink">
          {describeProjectError(remove.error)}
        </p>
      ) : null}
      <AskFirstDialog
        open={removing !== null}
        onOpenChange={(open) => (open ? undefined : setRemoving(null))}
        title={removing?.kind === "TEXT" ? "Xóa mẫu chữ này?" : "Xóa ảnh này?"}
        keep="Hủy"
        deed="Xóa"
        onConfirm={() => removing && remove.mutate(removing)}
      >
        {`“${removing?.name ?? ""}” sẽ bị xóa khỏi thư viện. Các bản đã dùng nó không bị ảnh hưởng, kể cả bản đã gửi duyệt.`}
      </AskFirstDialog>
    </div>
  );
}
