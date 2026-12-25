"use client";

import { ProjectListFailed } from "@/features/product-design/components/project-list-states";

export default function ProjectsError({ error, retry }: { error: Error; retry: () => void }) {
  return <ProjectListFailed error={error} onRetry={retry} />;
}
