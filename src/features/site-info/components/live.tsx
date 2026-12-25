"use client";

import { lazy } from "react";

/**
 * The blocks that read for themselves in the browser, each asked for only when it is drawn (`server-first.tsx`): they
 * bring the query, axios and the schemas with them, which a public page needs for nothing else. This file is all a
 * page carries of them.
 *
 * It gives out functions, not the lazy components themselves: a page's data already names what a client file exports by
 * a lazy reference, and React takes no lazy inside a lazy.
 */

const FooterLegal = lazy(() =>
  import("./seller-live").then((module) => ({ default: module.FooterLegalLive })),
);
export function FooterLegalLive() {
  return <FooterLegal />;
}

const Details = lazy(() =>
  import("./seller-live").then((module) => ({ default: module.SellerDetailsLive })),
);
export function SellerDetailsLive({ className }: { className?: string | undefined }) {
  return <Details className={className} />;
}

const Imprint = lazy(() =>
  import("./seller-live").then((module) => ({ default: module.SellerImprintLive })),
);
export function SellerImprintLive() {
  return <Imprint />;
}

const Contacts = lazy(() =>
  import("./seller-live").then((module) => ({ default: module.SellerContactsLive })),
);
export function SellerContactsLive() {
  return <Contacts />;
}

const Phone = lazy(() =>
  import("./seller-live").then((module) => ({ default: module.SellerPhoneLive })),
);
export function SellerPhoneLive() {
  return <Phone />;
}

const Address = lazy(() =>
  import("./seller-live").then((module) => ({ default: module.SellerAddressLive })),
);
export function SellerAddressLive() {
  return <Address />;
}

const Comparison = lazy(() =>
  import("./print-live").then((module) => ({ default: module.PrintComparisonLive })),
);
export function PrintComparisonLive() {
  return <Comparison />;
}

const Matrix = lazy(() =>
  import("./print-live").then((module) => ({ default: module.PrintMatrixLive })),
);
export function PrintMatrixLive() {
  return <Matrix />;
}

const TypeFacts = lazy(() =>
  import("./print-live").then((module) => ({ default: module.ProductTypeFactsLive })),
);
export function ProductTypeFactsLive({ code }: { code: string }) {
  return <TypeFacts code={code} />;
}
