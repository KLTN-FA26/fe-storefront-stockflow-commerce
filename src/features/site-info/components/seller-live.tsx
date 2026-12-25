"use client";

import { useSellerProfile } from "../queries";
import {
  FooterLegalView,
  SellerAddressView,
  SellerContactsView,
  SellerDetailsView,
  SellerImprintView,
  SellerPhoneView,
} from "./seller-views";

// The seller's blocks reading the profile from the browser: where the server could not (`server-first.tsx`).

export function FooterLegalLive() {
  const { data, isPending } = useSellerProfile();
  return <FooterLegalView profile={data} isPending={isPending} />;
}

export function SellerDetailsLive({ className }: { className?: string | undefined }) {
  const { data, isPending, refetch } = useSellerProfile();
  return (
    <SellerDetailsView
      profile={data}
      isPending={isPending}
      onRetry={() => void refetch()}
      className={className}
    />
  );
}

export function SellerImprintLive() {
  const { data, isPending, refetch } = useSellerProfile();
  return <SellerImprintView profile={data} isPending={isPending} onRetry={() => void refetch()} />;
}

export function SellerContactsLive() {
  const { data, isPending, refetch } = useSellerProfile();
  return <SellerContactsView profile={data} isPending={isPending} onRetry={() => void refetch()} />;
}

export function SellerPhoneLive() {
  return <SellerPhoneView profile={useSellerProfile().data} />;
}

export function SellerAddressLive() {
  return <SellerAddressView profile={useSellerProfile().data} />;
}
