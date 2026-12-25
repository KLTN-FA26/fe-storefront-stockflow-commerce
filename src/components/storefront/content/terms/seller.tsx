import { SellerDetailsLive } from "@/features/site-info/components/live";
import { SellerDetailsView } from "@/features/site-info/components/seller-views";
import { ServerFirst } from "@/features/site-info/components/server-first";
import { legalRows } from "@/features/site-info/selectors";
import { readSellerProfile } from "@/features/site-info/server";
import { cn } from "@/lib/cn";

import css from "./parties.module.css";

import type { SellerProfile } from "@/features/site-info/types";

/** The seller as registered: the name as large as the buyer's beside it, then the data the contract gives of it. */
export function SellerParty({ profile }: { profile: SellerProfile }) {
  return (
    <>
      <p className={cn("text-balance", css.who, css.name)}>{profile.legalName}</p>
      <dl className={cn("text-support", css.data)}>
        {legalRows(profile).map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="text-pretty">{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** Drawn on the server from the back end's own profile; where that has none the browser asks for it again. */
export function Seller() {
  return (
    <ServerFirst
      read={readSellerProfile}
      draw={(profile) => (profile.legalName ? <SellerParty profile={profile} /> : null)}
      live={<SellerDetailsLive className={css.unread} />}
      loading={
        <div className={css.unread}>
          <SellerDetailsView isPending />
        </div>
      }
    />
  );
}
