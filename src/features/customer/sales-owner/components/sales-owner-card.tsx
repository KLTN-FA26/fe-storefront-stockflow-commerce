"use client";

import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { cta } from "@/components/storefront/cta";
import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { sheet } from "../../shared/sheet";
import { canRequestChange, shownOwner } from "../lifecycle";
import { useMyOwnerChangeRequests, useMySalesOwner } from "../queries";
import { ChangeRequestDialog } from "./change-request-dialog";
import { ChangeRequestStatus } from "./change-request-status";

const card =
  "bg-bg-surface text-ink-primary relative flex min-h-[16rem] flex-col px-7 pt-6 pb-6 shadow-[var(--sh-leaf)]";

/**
 * The visiting card of the one who looks after the company (KE-HOACH sales owner §10.5), and of who answers for them
 * while they are away. No staff e-mail or phone: the customer reaches them through the chat. The customer may ask for
 * another person; the card then says where that stands. Left out when the customer has nobody yet or the BE does not
 * offer it; the asking, when its endpoint is not there.
 */
export function SalesOwnerCard({ className }: { className?: string }) {
  const signedIn = useSignedIn() === true;
  const query = useMySalesOwner(signedIn);
  const owner = shownOwner(query.data);
  const requests = useMyOwnerChangeRequests(signedIn && owner !== null);
  const [asking, setAsking] = useState(false);

  if (signedIn && query.isPending) {
    return (
      <div
        role="status"
        aria-label="Đang tải nhân viên kinh doanh"
        {...sheet}
        className={cn(card, className)}
      >
        <span
          aria-hidden="true"
          className="mt-auto animate-pulse space-y-3 motion-reduce:animate-none"
        >
          <span className="bg-bg-muted block h-5 w-48 rounded-[var(--r-sm)]" />
          <span className="bg-bg-muted block h-8 w-64 max-w-full rounded-[var(--r-sm)]" />
          <span className="bg-bg-muted block h-11 w-36 rounded-[var(--r-sm)]" />
        </span>
      </div>
    );
  }
  if (!owner) return null;

  const available = Array.isArray(requests.data);
  const latest = requests.data?.[0];
  return (
    <section aria-labelledby="sales-owner-heading" {...sheet} className={cn(card, className)}>
      <p aria-hidden="true" className="text-support font-semibold">
        StockFlow
      </p>
      <div className="mt-auto pt-8">
        <h2 id="sales-owner-heading" className="text-note text-ink-secondary">
          Nhân viên kinh doanh của Quý khách
        </h2>
        <p className="text-section font-semibold break-words">{owner.name}</p>
        {owner.cover ? (
          <p className="text-note break-words">Hiện có {owner.cover} hỗ trợ thay.</p>
        ) : null}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-1 gap-y-2">
        <Link href={STORE_ROUTES.chat.new} className={cta()}>
          <MessageCircle aria-hidden="true" className="size-4" />
          Nhắn tin
        </Link>
        {available && canRequestChange(latest) ? (
          <Button type="button" variant="ghost" onClick={() => setAsking(true)}>
            Đổi người hỗ trợ
          </Button>
        ) : null}
      </div>
      {available && latest ? <ChangeRequestStatus request={latest} /> : null}
      {available ? <ChangeRequestDialog open={asking} onOpenChange={setAsking} /> : null}
    </section>
  );
}
