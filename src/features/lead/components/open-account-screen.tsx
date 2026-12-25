"use client";

import { useState } from "react";

import { cn } from "@/lib/cn";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { onPaper, paperHalf, splitGrid } from "@/components/storefront/auth/split";
import { PageInk } from "@/components/storefront/home/page-ink";

import { brandOf } from "../company-brand";
import { AccountInk } from "./account-ink";
import { AlreadyCustomer, RequestSent } from "./account-notes";
import { LeadForm } from "./lead-form";

/**
 * `/mo-tai-khoan`: "Mở tài khoản doanh nghiệp / Yêu cầu tư vấn", channel B of KE-HOACH sales owner §10.3. Public: the
 * catalogue and the portal are for customers Sales verified, so a new business leaves a request instead of signing up.
 * The visitor's cup stays in place on its ink while the form scrolls, and takes the company's name once it is typed; the
 * name goes nowhere else. Once sent, the same answer for everyone, a customer's company included.
 */
export function OpenAccountScreen() {
  const [sent, setSent] = useState(false);
  const [company, setCompany] = useState("");
  const signedIn = useSignedIn();
  return (
    <div data-ground="coffee" className={cn(splitGrid, "bg-bg-surface text-ink-primary")}>
      <PageInk of="account">
        <AccountInk company={brandOf(company)} sent={sent} />
      </PageInk>
      <div className={paperHalf}>
        <div className={cn(onPaper, "page-screen flex flex-col py-12")}>
          {signedIn ? (
            <AlreadyCustomer />
          ) : sent ? (
            <RequestSent />
          ) : (
            // Not for a customer, not even before the browser has read the session.
            <div className="[[data-session=customer]_&]:hidden">
              <LeadForm onCompany={setCompany} onSent={() => setSent(true)} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
