import { ProjectWithCatalog } from "./project-with-catalog";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dự án thiết kế" };

/**
 * `?ask=quote` opens the ask for a quote at once ("Xin báo giá" on a design, UX round 3 K3), over the design `design`
 * names; `?ask=design` the choice of a product, from an empty project's place on the list.
 */
export default async function DesignProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<"ask" | "design", string | string[] | undefined>>;
}) {
  const [{ id }, { ask, design }] = await Promise.all([params, searchParams]);
  return (
    <ProjectWithCatalog
      projectId={id}
      ask={
        ask === "quote"
          ? { what: ask, design: typeof design === "string" ? design : undefined }
          : ask === "design"
            ? { what: ask }
            : undefined
      }
    />
  );
}
