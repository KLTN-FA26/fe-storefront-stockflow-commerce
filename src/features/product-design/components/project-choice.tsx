"use client";

import { RadioGroupItem } from "@/components/ui/radio-group";
import { cn } from "@/lib/cn";

import { PROJECT_DESIGN_LIMIT } from "../project-schemas";
import { GoodsBand } from "./goods-band";
import { useShownDesigns } from "./use-shown-designs";

import type { ProjectSummary } from "../types";

/** Projects to choose from, three in a row, inside a `RadioGroup` whose value is the project's id. */
export const projectChoiceGrid = "grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-3";

/** An open project to choose, told by its goods and its name. A full one takes no more designs (docs 12 BR-23). */
export function ProjectChoice({ project }: { project: ProjectSummary }) {
  const { ref, designs } = useShownDesigns<HTMLLabelElement>(project);
  const full = project.designCount >= PROJECT_DESIGN_LIMIT;
  return (
    <label
      ref={ref}
      className={cn(
        "group outline-ink-primary block rounded-[var(--r-md)] outline-offset-6 has-[[data-state=checked]]:outline-2",
        full ? "cursor-not-allowed opacity-50" : "cursor-pointer",
      )}
    >
      <GoodsBand
        designs={designs.data}
        count={project.designCount}
        sizes="(min-width: 64rem) 8rem, 25vw"
        className="h-36"
      />
      <span className="mt-3 flex items-start gap-3">
        <RadioGroupItem
          value={project.id}
          disabled={full}
          aria-label={`Chọn dự án ${project.name}`}
          className="mt-0.5"
        />
        <span className="min-w-0">
          <span className="text-support line-clamp-2 font-semibold text-pretty break-words">
            {project.name}
          </span>
          <span className="text-note text-ink-secondary block tabular-nums">
            {full
              ? `Đã đủ ${PROJECT_DESIGN_LIMIT} bản`
              : `${project.designCount}/${PROJECT_DESIGN_LIMIT} bản`}
          </span>
        </span>
      </span>
    </label>
  );
}

/** Where the projects to choose from will stand, while they are read. */
export function ProjectChoicesSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách dự án"
      className={cn(projectChoiceGrid, "animate-pulse motion-reduce:animate-none")}
    >
      {[0, 1, 2].map((index) => (
        <div key={index} aria-hidden="true">
          <div className="bg-bg-muted h-36 rounded-[var(--r-md)]" />
          <div className="bg-bg-muted mt-3 h-6 w-3/5 rounded-[var(--r-sm)]" />
        </div>
      ))}
    </div>
  );
}
