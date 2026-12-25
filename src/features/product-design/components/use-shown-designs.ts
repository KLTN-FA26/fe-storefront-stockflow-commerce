"use client";

import { useQuery } from "@tanstack/react-query";

import { useSeen } from "@/hooks/use-seen";

import { projectQuery } from "../queries";

import type { ProjectSummary } from "../types";

/**
 * A project's designs for its picture in a list, asked for once `ref` comes near the window: the list's own answer has no
 * pictures, and a customer may have a hundred projects.
 */
export function useShownDesigns<T extends Element>(
  project: Pick<ProjectSummary, "id" | "designCount">,
) {
  const [ref, seen] = useSeen<T>();
  const designs = useQuery({
    ...projectQuery(project.id),
    select: (detail) => detail.designs,
    enabled: seen && project.designCount > 0,
  });
  return { ref, seen, designs };
}
