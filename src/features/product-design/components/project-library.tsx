"use client";

import { useState } from "react";

import { Notice } from "@/components/storefront/desk/notice";

import { describeProjectError } from "../errors";
import { useDeleteLibraryItem } from "../library-mutations";
import { libraryActions } from "../library-rules";
import { useProjectLibrary } from "../queries";
import { AskFirstDialog } from "./ask-first-dialog";
import { LibraryImages, LibrarySkeleton, LibraryTexts } from "./project-library-panels";

import type { DesignProject, LibraryImage, LibraryItem, LibraryText } from "../types";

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
    <section aria-labelledby="project-library-title" className="space-y-10">
      <div>
        <h2 id="project-library-title" className="sr-only">
          Thư viện dự án
        </h2>
        <p className="text-support text-ink-secondary">
          Ảnh và mẫu chữ dùng chung cho mọi bản trong dự án.
        </p>
      </div>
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
    </section>
  );
}
