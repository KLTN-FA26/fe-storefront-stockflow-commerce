import { redirect } from "next/navigation";

import { STORE_ROUTES } from "@/constants";

/** "Thiết kế của tôi" was dropped (2026-12-04): every design lives in a project (docs 12 BR-23), so old links land on the projects. */
export default function DesignPage() {
  redirect(STORE_ROUTES.design.projects);
}
