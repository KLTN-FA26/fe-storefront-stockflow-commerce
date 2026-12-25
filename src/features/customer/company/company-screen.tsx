"use client";

import { CompanyFrame } from "@/components/storefront/desk/company-frame";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { creditSummary, useMyCreditPosition } from "@/lib/credit-position";

import { CreditLine } from "../credit";
import { CreditRequestSection } from "../credit-request";
import { LegalDetails, useMyLegalProfile } from "../legal-profile";
import { ContactDetails } from "../profile";
import { SalesOwnerCard } from "../sales-owner";
import { FactsSkeleton } from "../shared/facts-skeleton";

/** Holds the room of words not known yet: no name gives way to another, and nothing under them moves. */
const BLANK = "\u00a0";

/**
 * Who the customer is to us, in one window: what it may still order on credit, the company as our papers name it, how it
 * is reached, and at the right the one who looks after it (their card lies over the cover's lower edge, as the transfer
 * slip does on "Thanh toán") with what was asked for of its credit. A customer with neither credit nor a debt starts at
 * their own details.
 */
export function CompanyScreen() {
  const signedIn = useSignedIn() === true;
  const { data: legal, isPending } = useMyLegalProfile(signedIn);
  const position = useMyCreditPosition(signedIn);
  const onCredit =
    signedIn && (position.isPending || (position.data && creditSummary(position.data)));
  const name = legal?.legalName?.trim();
  return (
    <CompanyFrame
      title={name || (isPending ? BLANK : "Thông tin công ty")}
      head={
        name || isPending ? (
          <p className="text-support max-w-[34em] text-pretty">
            {name ? "Hợp đồng và hóa đơn điện tử được lập theo tên này." : BLANK}
          </p>
        ) : null
      }
    >
      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_28.5rem] lg:grid-rows-[auto_1fr]">
        <SalesOwnerCard className="lg:col-start-2 lg:-mt-36" />
        <div className="@container space-y-12 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          {onCredit ? <CreditLine /> : null}
          <div className="grid gap-x-12 gap-y-12 @[40rem]:grid-cols-2">
            {isPending ? (
              // Its place is kept: the contact details beside it would otherwise start here and move over.
              <FactsSkeleton label="Đang tải thông tin pháp lý" lines={5} heading />
            ) : legal ? (
              <LegalDetails profile={legal} />
            ) : null}
            <ContactDetails />
          </div>
        </div>
        {/* Nothing is asked for of a credit that could not be read. */}
        {position.data ? (
          <div className="space-y-5 lg:col-start-2">
            {onCredit ? null : <CreditLine />}
            <CreditRequestSection enabled={signedIn} />
          </div>
        ) : null}
      </div>
    </CompanyFrame>
  );
}
