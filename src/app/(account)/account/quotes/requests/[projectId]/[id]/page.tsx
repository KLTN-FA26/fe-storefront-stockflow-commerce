import { RequestPage } from "./request-page";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Yêu cầu báo giá" };

export default async function QuoteRequestPage({
  params,
}: {
  params: Promise<{ projectId: string; id: string }>;
}) {
  const { projectId, id } = await params;
  return <RequestPage projectId={projectId} requestId={id} />;
}
