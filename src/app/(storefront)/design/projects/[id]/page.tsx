import { ProjectWithCatalog } from "./project-with-catalog";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dự án thiết kế" };

/** `?ask=quote` opens the project's quote request at once ("Xin báo giá" on a design, UX round 3 K3). */
export default async function DesignProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ask?: string | string[] }>;
}) {
  const [{ id }, { ask }] = await Promise.all([params, searchParams]);
  return <ProjectWithCatalog projectId={id} askQuote={ask === "quote"} />;
}
