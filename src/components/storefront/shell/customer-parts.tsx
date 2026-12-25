"use client";

import dynamic from "next/dynamic";

import { HeaderAccountLink } from "@/features/auth/components/header-account-link";
import { useSignedIn } from "@/lib/auth/use-signed-in";

/*
 * What only a signed-in customer's browser downloads: the search, the bell and the chat with its live socket. A visitor
 * reads the public pages without any of it. The room of the second row is kept by the style sheet from the first
 * paint (`data-session`), so nothing moves when it arrives.
 */
const Actions = dynamic(() => import("./customer-header").then((part) => part.CustomerActions), {
  ssr: false,
});
const Account = dynamic(() => import("./customer-header").then((part) => part.AccountMenu), {
  ssr: false,
});
const Row = dynamic(() => import("./customer-header").then((part) => part.CustomerRow), {
  ssr: false,
});
const Fab = dynamic(() => import("./chat-fab").then((part) => part.ChatFab), { ssr: false });

export function CustomerHeaderActions() {
  return useSignedIn() === true ? <Actions /> : null;
}

/** The end of the row: the way in for a visitor, a customer's own name. */
export function AccountEntry({ className }: { className: string }) {
  return useSignedIn() === true ? (
    <Account className={className} />
  ) : (
    <HeaderAccountLink className={className} />
  );
}

export function CustomerHeaderRow() {
  const signedIn = useSignedIn();
  return (
    <div className="border-border-default hidden h-13 border-t md:h-11 [[data-session=customer]_&]:block">
      {signedIn === true ? <Row /> : null}
    </div>
  );
}

export function CustomerChatFab({ spaceClassName }: { spaceClassName?: string | undefined }) {
  return useSignedIn() === true ? <Fab spaceClassName={spaceClassName} /> : null;
}
