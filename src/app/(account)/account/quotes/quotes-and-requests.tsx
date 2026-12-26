"use client";

import { Notice } from "@/components/storefront/desk/notice";
import { AskedRequestRow } from "@/features/product-design/components/asked-request-row";
import { useAskedRequests } from "@/features/product-design/use-asked-requests";
import { QuotesScreen } from "@/features/quote/components/quotes-screen";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";

import type { ProjectQuoteRequest } from "@/features/product-design/types";

const rowOf = (request: ProjectQuoteRequest) => ({
  id: request.id,
  projectId: request.projectId,
  row: <AskedRequestRow request={request} />,
});

/** The customer's quotes, with what was asked for and has none; the requests are another feature's to read. */
export function QuotesAndRequests() {
  const asked = useAskedRequests(useHasPermission(PERM.designsRead));
  return (
    <QuotesScreen
      asked={{
        waiting: asked.requests.map(rowOf),
        turnedDown: asked.turnedDown.map(rowOf),
        isPending: asked.isPending,
        notice: asked.isError ? (
          <Notice
            title="Chưa tải được các yêu cầu đang chờ báo giá"
            onRetry={asked.refetch}
            retrying={asked.isFetching}
          />
        ) : null,
      }}
    />
  );
}
