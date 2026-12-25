"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { saveFromLink } from "@/lib/documents";
import type { ContractDocument } from "../contract-schemas";
import { isSigningUnavailable } from "../contract-signing-api";
import { describeSigningError } from "../contract-signing-rules";

/** Downloads a paper that hangs on a contract. A back end that has none yet answers so, and the button goes. */
export function ContractLinkButton({
  label,
  load,
}: {
  label: string;
  load: () => Promise<ContractDocument | null>;
}) {
  const [hidden, setHidden] = useState(false);
  const mutation = useMutation({ mutationFn: load });
  if (hidden) return null;
  const download = () => {
    mutation.mutate(undefined, {
      onSuccess: (link) => {
        if (link) saveFromLink(link.url);
        else setHidden(true);
      },
      onError: (error) => {
        if (isSigningUnavailable(error)) setHidden(true);
      },
    });
  };
  return (
    <div className="space-y-1">
      <Button variant="link" onClick={download} disabled={mutation.isPending}>
        <FileDown aria-hidden className="size-4" />
        {mutation.isPending ? "Đang tải..." : label}
      </Button>
      {mutation.error && (
        <p role="alert" className="text-danger-ink text-note">
          {describeSigningError(mutation.error)}
        </p>
      )}
    </div>
  );
}
