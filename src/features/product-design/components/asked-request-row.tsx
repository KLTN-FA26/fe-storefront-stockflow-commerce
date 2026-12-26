"use client";

import { useQuery } from "@tanstack/react-query";

import { STORE_ROUTES } from "@/constants";
import { DealRow } from "@/components/storefront/desk/deal-row";
import { useSeen } from "@/hooks/use-seen";
import { goodsOfDeal } from "@/lib/domain/goods-count";
import { formatDate } from "@/lib/format/date";

import { projectQuery } from "../project-queries";
import { goodsOf } from "./project-goods";
import { statusMetaOf } from "./quote-request-status";
import { isLineReturned, isPastRequest, requestNote } from "./request-words";

import type { ProjectQuoteRequest } from "../types";

/**
 * A request in the list of quotes, until its quote takes its place: what it is for, when it was sent, what it waits for,
 * or how it ended where it had none. It has no price. Its picture is the design's, asked for once the row is near the
 * window.
 */
export function AskedRequestRow({ request }: { request: ProjectQuoteRequest }) {
  const [ref, seen] = useSeen<HTMLElement>();
  const { id, projectId, projectName, requestedAt, lines } = request;
  const project = useQuery({ ...projectQuery(projectId), enabled: seen });
  const [first] = lines;
  const design = project.data?.designs.find((one) => one.id === first?.designId);
  return (
    <DealRow
      ref={ref}
      href={STORE_ROUTES.account.quotes.request(projectId, id)}
      label="Xem yêu cầu báo giá"
      picture={{
        ...(design ? goodsOf(design) : { said: [first?.designName] }),
        pending: project.isPending,
      }}
      title={goodsOfDeal(first?.designName, lines.length) ?? projectName}
      meta={`Gửi yêu cầu ngày ${formatDate(requestedAt)} · Dự án: ${projectName}`}
      state={statusMetaOf(request).label}
      waiting={!isPastRequest(request) && lines.some(isLineReturned)}
      note={requestNote(request)}
      amount={null}
    />
  );
}
