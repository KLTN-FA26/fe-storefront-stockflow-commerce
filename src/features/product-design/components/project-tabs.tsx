"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";

import { deskTab } from "@/components/storefront/desk/desk-page";

const VIEWS = ["designs", "library"] as const;
export type ProjectView = (typeof VIEWS)[number];

const LABEL: Record<ProjectView, string> = { designs: "Bản thiết kế", library: "Thư viện" };

/** Which part of a project is open is in the address (`?view=library`): a reload, Back or a link keeps it. */
export const useProjectView = () =>
  useQueryState(
    "view",
    parseAsStringLiteral(VIEWS).withDefault("designs").withOptions({ history: "push" }),
  );

/** The two parts of a project, on the foot of its cover: what is drawn, and the pictures and texts it is drawn with. */
export function ProjectTabs({
  view,
  onView,
}: {
  view: ProjectView;
  onView: (view: ProjectView) => void;
}) {
  return (
    <div role="group" aria-label="Các phần của dự án" className="flex gap-7">
      {VIEWS.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          className={deskTab}
          onClick={() => onView(id)}
        >
          {LABEL[id]}
        </button>
      ))}
    </div>
  );
}
