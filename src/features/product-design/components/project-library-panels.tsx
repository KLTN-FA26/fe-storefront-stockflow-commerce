"use client";

import { LIBRARY_LIMIT } from "../library-rules";
import { LibraryDropzone } from "./project-library-dropzone";
import { ImageTile, TextRow } from "./project-library-rows";

import type { Gate } from "../project-rules";
import type { LibraryImage, LibraryItem, LibraryText } from "../types";
import type { ReactNode } from "react";

const TILES = "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4";

/** One kind of thing the library keeps, and how much of its room is taken. */
function Group({
  id,
  title,
  count,
  children,
}: {
  id: string;
  title: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="text-support mb-4 font-semibold">
        {title}{" "}
        <span className="text-note text-ink-secondary font-normal tabular-nums">
          {`${count}/${LIBRARY_LIMIT}`}
        </span>
      </h3>
      {children}
    </section>
  );
}

export function LibraryImages({
  projectId,
  images,
  addGate,
  removeGate,
  onRemove,
}: {
  projectId: string;
  images: readonly LibraryImage[];
  addGate: Gate;
  removeGate: Gate;
  onRemove: (item: LibraryItem) => void;
}) {
  return (
    <Group id="project-library-images" title="Ảnh" count={images.length}>
      {/* The upload box is the first tile, beside the images it adds to. */}
      <ul aria-label="Ảnh của dự án" className={TILES}>
        <li>
          <LibraryDropzone projectId={projectId} gate={addGate} />
        </li>
        {images.map((item) => (
          <ImageTile key={item.id} item={item} gate={removeGate} onRemove={() => onRemove(item)} />
        ))}
      </ul>
    </Group>
  );
}

export function LibraryTexts({
  texts,
  removeGate,
  onRemove,
}: {
  texts: readonly LibraryText[];
  removeGate: Gate;
  onRemove: (item: LibraryItem) => void;
}) {
  return (
    <Group id="project-library-texts" title="Mẫu chữ" count={texts.length}>
      {texts.length > 0 ? (
        <ul
          aria-label="Mẫu chữ của dự án"
          className="divide-border-default border-border-default grid divide-y border-y"
        >
          {texts.map((item) => (
            <TextRow key={item.id} item={item} gate={removeGate} onRemove={() => onRemove(item)} />
          ))}
        </ul>
      ) : (
        <p className="text-support text-ink-secondary max-w-[40em] text-pretty">
          Chưa có mẫu chữ nào. Trong trang thiết kế, chọn chữ rồi lưu thành mẫu chữ của dự án.
        </p>
      )}
    </Group>
  );
}

export function LibrarySkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải thư viện"
      className={`${TILES} animate-pulse motion-reduce:animate-none`}
    >
      {[0, 1, 2, 3].map((index) => (
        <div
          key={index}
          aria-hidden="true"
          className="bg-bg-muted aspect-square rounded-[var(--r-sm)]"
        />
      ))}
    </div>
  );
}
