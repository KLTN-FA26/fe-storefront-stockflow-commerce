import { readSellerProfile } from "../server";
import {
  FooterLegalLive,
  SellerAddressLive,
  SellerContactsLive,
  SellerDetailsLive,
  SellerImprintLive,
  SellerPhoneLive,
} from "./live";
import {
  FooterLegalView,
  SellerAddressView,
  SellerContactsView,
  SellerDetailsView,
  SellerImprintView,
  SellerPhoneView,
} from "./seller-views";
import { ServerFirst } from "./server-first";

// The seller's blocks for the server's pages; what each shows is said where it is drawn (`seller-views.tsx`). A profile
// without a legal name names no company: that is the browser's to ask again, as after a failed read.

export function FooterLegalBlock() {
  return (
    <ServerFirst
      read={readSellerProfile}
      draw={(profile) => (profile.legalName ? <FooterLegalView profile={profile} /> : null)}
      live={<FooterLegalLive />}
      loading={<FooterLegalView isPending />}
    />
  );
}

export function SellerDetails({ className }: { className?: string }) {
  return (
    <ServerFirst
      read={readSellerProfile}
      draw={(profile) =>
        profile.legalName ? <SellerDetailsView profile={profile} className={className} /> : null
      }
      live={<SellerDetailsLive className={className} />}
      loading={<SellerDetailsView isPending />}
    />
  );
}

export function SellerImprint() {
  return (
    <ServerFirst
      read={readSellerProfile}
      draw={(profile) => (profile.legalName ? <SellerImprintView profile={profile} /> : null)}
      live={<SellerImprintLive />}
      loading={<SellerImprintView isPending />}
    />
  );
}

export function SellerContacts() {
  return (
    <ServerFirst
      read={readSellerProfile}
      draw={(profile) => <SellerContactsView profile={profile} />}
      live={<SellerContactsLive />}
      loading={<SellerContactsView isPending />}
    />
  );
}

export function SellerPhone() {
  return (
    <ServerFirst
      read={readSellerProfile}
      draw={(profile) => <SellerPhoneView profile={profile} />}
      live={<SellerPhoneLive />}
      loading={<SellerPhoneView />}
    />
  );
}

export function SellerAddress() {
  return (
    <ServerFirst
      read={readSellerProfile}
      draw={(profile) => <SellerAddressView profile={profile} />}
      live={<SellerAddressLive />}
      loading={null}
    />
  );
}
