"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useIsMutating } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";

import { PdfField } from "@/components/storefront/pdf-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber } from "@/lib/format/number";

import {
  isSigningUnavailable,
  requestContractChanges,
  uploadContractSignature,
} from "../contract-signing-api";
import { signingKeys, useContractAction } from "../contract-signing-queries";
import { changeRequestInputSchema, uploadSigningInputSchema } from "../contract-signing-schemas";

import { ContractSignerFields } from "./contract-signer-fields";
import { ContractSigningError } from "./contract-signing-error";

import type { z } from "zod";
import type { Contract } from "../contract-schemas";

interface Props {
  contract: Contract;
  onClose: () => void;
  onUnavailable: () => void;
}

const REASON_MAX = 2000;

const SAID = {
  upload: {
    title: "Tải lên bản đã ký",
    about:
      "Bản scan đã ký hoặc PDF có chữ ký số. Hệ thống kiểm tra chữ ký và nội dung so với bản đã gửi.",
  },
  change: {
    title: "Yêu cầu sửa hợp đồng",
    about: "Hợp đồng hiện tại trở về bản nháp. Chúng tôi soạn bản mới để Quý khách xem và ký.",
  },
} as const;

/** The two other answers to a contract that waits: signed outside the browser, or sent back with what to change. */
export function ContractFallbackDialog({
  mode,
  contract,
  onClose,
  onUnavailable,
}: Props & { mode: keyof typeof SAID }) {
  const pending = useIsMutating({ mutationKey: signingKeys.action(contract.orderId) }) > 0;
  const { title, about } = SAID[mode];
  const Form = mode === "upload" ? UploadForm : ChangeForm;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!pending}
        className="max-h-[92dvh] overflow-y-auto sm:max-w-lg"
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{about}</DialogDescription>
        </DialogHeader>
        <Form contract={contract} onClose={onClose} onUnavailable={onUnavailable} />
      </DialogContent>
    </Dialog>
  );
}

function ChangeForm({ contract, onClose, onUnavailable }: Props) {
  const form = useForm<z.infer<typeof changeRequestInputSchema>>({
    resolver: zodResolver(changeRequestInputSchema),
    defaultValues: { reason: "" },
  });
  const reason = useWatch({ control: form.control, name: "reason" });
  const error = form.formState.errors.reason;
  const mutation = useContractAction(
    contract.orderId,
    ({ reason }: z.infer<typeof changeRequestInputSchema>) =>
      requestContractChanges(contract.orderId, contract.version, reason),
    "Đã gửi yêu cầu sửa hợp đồng.",
  );
  return (
    <form
      className="grid gap-5"
      noValidate
      onSubmit={form.handleSubmit((input) =>
        mutation.mutate(input, {
          onSuccess: onClose,
          onError: (e) => {
            if (isSigningUnavailable(e)) onUnavailable();
          },
        }),
      )}
    >
      <div className="space-y-1.5">
        <Label htmlFor="change-reason">Nội dung cần sửa (từ 10 ký tự)</Label>
        <Textarea
          id="change-reason"
          rows={5}
          maxLength={REASON_MAX}
          disabled={mutation.isPending}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "change-reason-error" : "change-reason-count"}
          {...form.register("reason")}
        />
        {error ? (
          <p id="change-reason-error" role="alert" className="text-danger-ink text-note">
            {error.message}
          </p>
        ) : (
          <p id="change-reason-count" className="text-ink-secondary text-note tabular-nums">
            {formatNumber(reason.length)}/{formatNumber(REASON_MAX)} ký tự
          </p>
        )}
      </div>
      {mutation.error ? (
        <ContractSigningError error={mutation.error} orderId={contract.orderId} />
      ) : null}
      <DialogFooter>
        <Button type="button" variant="outline" disabled={mutation.isPending} onClick={onClose}>
          Quay lại
        </Button>
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? "Đang gửi…" : "Gửi yêu cầu sửa"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function UploadForm({ contract, onClose, onUnavailable }: Props) {
  const form = useForm<
    z.input<typeof uploadSigningInputSchema>,
    unknown,
    z.output<typeof uploadSigningInputSchema>
  >({
    resolver: zodResolver(uploadSigningInputSchema),
    defaultValues: { signerName: "", signerTitle: "" },
  });
  const mutation = useContractAction(
    contract.orderId,
    (input: z.output<typeof uploadSigningInputSchema>) =>
      uploadContractSignature(
        contract.orderId,
        contract.version,
        input.file!,
        input.signerName,
        input.signerTitle,
      ),
    "Đã nhận bản ký, chờ công ty ký.",
  );
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((input) =>
        mutation.mutate(input, {
          onSuccess: onClose,
          onError: (e) => {
            if (isSigningUnavailable(e)) onUnavailable();
          },
        }),
      )}
    >
      <fieldset disabled={mutation.isPending} className="grid gap-5">
        <PdfField
          id="signed-pdf"
          label="Bản đã ký (PDF, tối đa 20 MB)"
          error={form.formState.errors.file?.message}
          {...form.register("file")}
        />
        <ContractSignerFields register={form.register} errors={form.formState.errors} />
        {mutation.error ? (
          <ContractSigningError error={mutation.error} orderId={contract.orderId} />
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>
            Quay lại
          </Button>
          <Button type="submit">
            {mutation.isPending ? "Đang kiểm tra tệp…" : "Tải lên và xác nhận ký"}
          </Button>
        </DialogFooter>
      </fieldset>
    </form>
  );
}
