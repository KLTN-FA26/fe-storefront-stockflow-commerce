"use client";

import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { NoPaperPage } from "@/components/storefront/desk/no-paper-page";
import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";
import { isPrintSampleNotFound, roundOf, useMyPrintSampleRound } from "@/lib/print-samples";

import { PrintSampleLoadError, SampleRoomSkeleton } from "./print-sample-states";
import { SampleRoom } from "./sample-room";

interface SampleRoundScreenProps {
  roundId: string;
  backHref: string;
}

/**
 * The round the e-mail, the bell or the chat card links to (`?round=`): read on its own, so it opens whichever page of
 * the list it is on. Another customer's round is a 404 like a missing one (13 BR-13), and says so.
 */
export function SampleRoundScreen({ roundId, backHref }: SampleRoundScreenProps) {
  const query = useMyPrintSampleRound(roundId);
  const round = roundOf(query.data, roundId);

  if (query.isPending) return <SampleRoomSkeleton />;
  if (query.data && round)
    return <SampleRoom key={round.id} sample={query.data} round={round} backHref={backHref} />;

  const missing = query.data !== undefined || isPrintSampleNotFound(query.error);
  return (
    <NoPaperPage
      back={{ href: backHref, label: L.navLabel }}
      title={missing ? "Không tìm thấy mẫu in này" : L.navLabel}
    >
      {missing ? (
        <>
          <p role="alert" className="text-read max-w-[36em] text-pretty">
            Đường dẫn có thể không đúng, hoặc mẫu không thuộc tài khoản của Quý khách.
          </p>
          <Link href={backHref} className={cn(cta({ look: "outline" }), "mt-6")}>
            Xem các mẫu in
          </Link>
        </>
      ) : (
        <PrintSampleLoadError
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      )}
    </NoPaperPage>
  );
}
