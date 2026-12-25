"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";

import { CreditRequestDialog } from "./request-dialog";

/** Asks for credit where it stands, and goes on to the request just sent. */
export function NewRequestButton({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" className={className} onClick={() => setAsking(true)}>
        {children}
      </Button>
      <CreditRequestDialog
        open={asking}
        onOpenChange={setAsking}
        onDone={(created) => {
          setAsking(false);
          router.push(STORE_ROUTES.account.creditRequest(created.id));
        }}
      />
    </>
  );
}
