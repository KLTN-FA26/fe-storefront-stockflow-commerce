"use client";

import { ProjectReadError } from "@/features/product-design/components/project-screen-states";

export default function ProjectError({ error, retry }: { error: Error; retry: () => void }) {
  return <ProjectReadError error={error} onRetry={retry} retrying={false} />;
}
