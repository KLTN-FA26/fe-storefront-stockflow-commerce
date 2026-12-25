"use client";

import { DeskSection } from "@/components/storefront/desk/desk-page";
import { Button } from "@/components/ui/button";

import { PROJECT_DESIGN_LIMIT } from "../project-schemas";
import { COLOR_DISCLAIMER } from "./color-disclaimer";
import { DesignTile } from "./design-tile";

import type { Gate } from "../project-rules";
import type { Design } from "../types";

/** The way to one more design, on a line of its own under them. */
function AddDesign({
  count,
  createGate,
  addGate,
  onCreate,
  onMoveIn,
}: {
  count: number;
  createGate: Gate;
  addGate: Gate;
  onCreate: () => void;
  onMoveIn: () => void;
}) {
  const reason = createGate.allowed ? null : createGate.reason;
  return (
    <div className="bg-bg-subtle mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 rounded-[var(--r-md)] px-7 py-5">
      <div>
        <h3 className="text-sub font-semibold">Thêm bản thiết kế</h3>
        <p className="text-support text-ink-secondary tabular-nums">
          {reason ? `${reason}.` : `Dự án đang có ${count}/${PROJECT_DESIGN_LIMIT} bản.`}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        {createGate.allowed ? (
          <Button type="button" variant="outline" onClick={onCreate}>
            Tạo bản mới
          </Button>
        ) : null}
        {addGate.allowed ? (
          <Button type="button" variant="outline" onClick={onMoveIn}>
            Chuyển bản có sẵn vào
          </Button>
        ) : null}
      </div>
    </div>
  );
}

const TITLE = "Các bản thiết kế";

/**
 * How wide each design is, in sixths of its row: two in a row, and three in the first where two would leave the last one
 * beside a hole. One alone has the whole width.
 */
const spanOf = (index: number, count: number) =>
  count === 1
    ? "md:col-span-2 xl:col-span-6"
    : count % 2 === 1 && index < 3
      ? "xl:col-span-2"
      : "xl:col-span-3";

/** The project's designs, large, and the way to one more. */
export function ProjectDesigns({
  designs,
  projectId,
  open,
  onDelete,
  ...add
}: {
  designs: readonly Design[];
  projectId: string;
  open: boolean;
  onDelete: (design: Design) => void;
  createGate: Gate;
  addGate: Gate;
  onCreate: () => void;
  onMoveIn: () => void;
}) {
  return (
    <DeskSection id="project-designs" title={TITLE}>
      {designs.length === 0 ? (
        <p className="text-read text-ink-secondary">Dự án đã đóng và không có bản thiết kế nào.</p>
      ) : (
        <>
          <ul
            aria-label="Các bản trong dự án"
            className="grid gap-x-8 gap-y-10 md:grid-cols-2 xl:grid-cols-6"
          >
            {designs.map((design, index) => (
              <li key={design.id} className={spanOf(index, designs.length)}>
                <DesignTile design={design} projectId={projectId} open={open} onDelete={onDelete} />
              </li>
            ))}
          </ul>
          {open ? <AddDesign count={designs.length} {...add} /> : null}
          <p className="text-note text-ink-secondary mt-8">{COLOR_DISCLAIMER}.</p>
        </>
      )}
    </DeskSection>
  );
}

/** Where the designs will stand, while they are read. */
export function ProjectDesignsSkeleton() {
  return (
    <DeskSection id="project-designs" title={TITLE}>
      <div
        role="status"
        aria-label="Đang tải danh sách thiết kế"
        className="grid animate-pulse gap-x-8 gap-y-10 motion-reduce:animate-none md:grid-cols-2"
      >
        {[0, 1].map((index) => (
          <div key={index} aria-hidden="true">
            <div className="bg-bg-muted h-72 rounded-[var(--r-md)] lg:h-80" />
            <div className="bg-bg-muted mt-4 h-7 w-3/5 rounded-[var(--r-sm)]" />
            <div className="bg-bg-muted mt-2 h-5 w-2/5 rounded-[var(--r-sm)]" />
          </div>
        ))}
      </div>
    </DeskSection>
  );
}
