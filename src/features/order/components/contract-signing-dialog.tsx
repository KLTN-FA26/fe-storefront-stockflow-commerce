"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/error";

import { isSigningUnavailable, requestContractOtp, signContract } from "../contract-signing-api";
import { useContractAction } from "../contract-signing-queries";
import { isOtpLocked } from "../contract-signing-rules";
import {
  signingConsentSchema,
  signingInputSchema,
  type SigningInput,
} from "../contract-signing-schemas";

import { ContractConsentStep } from "./contract-consent-step";
import { ContractOtpStep } from "./contract-otp-step";
import { ContractSignedStep } from "./contract-signed-step";
import { ContractSigningError } from "./contract-signing-error";

import type { Contract } from "../contract-schemas";

const STEPS = {
  consent: { title: "Ký hợp đồng", said: "Bước 1/3: Đọc và xác nhận" },
  otp: { title: "Nhập mã xác thực (OTP)", said: "Bước 2/3: Xác thực email" },
  signed: { title: "Quý khách đã ký hợp đồng", said: "Bước 3/3: Hoàn tất" },
} as const;

/** Signing a contract in the browser: read and state who signs, enter the code from the e-mail, done. */
export function ContractSigningDialog({
  contract,
  onClose,
  onUnavailable,
}: {
  contract: Contract;
  onClose: () => void;
  onUnavailable: () => void;
}) {
  const [step, setStep] = useState<keyof typeof STEPS>("consent");
  const [attemptsLeft, setAttemptsLeft] = useState<number>();
  const form = useForm<SigningInput>({
    resolver: zodResolver(signingInputSchema),
    defaultValues: {
      signerName: contract.buyerSigner?.name ?? "",
      signerTitle: contract.buyerSigner?.title ?? "",
      read: false,
      consent: false,
      otp: "",
    },
  });
  const otp = useMutation({
    mutationFn: () => requestContractOtp(contract.orderId),
    onSuccess: (data) => {
      if (!data.sentTo || !data.expiresAt || !data.resendAfter) {
        onUnavailable();
        return;
      }
      setStep("otp");
      setAttemptsLeft(5);
      form.setValue("otp", "");
      sign.reset();
    },
    onError: (error) => {
      if (isSigningUnavailable(error)) onUnavailable();
    },
  });
  const sign = useContractAction(
    contract.orderId,
    (input: SigningInput) => signContract(contract.orderId, contract.version, input),
    null,
  );
  const pending = otp.isPending || sign.isPending;
  const sendOtp = () => {
    const result = signingConsentSchema.safeParse(form.getValues());
    if (!result.success) {
      void form.trigger(["signerName", "signerTitle", "read", "consent"]);
      return;
    }
    otp.mutate();
  };
  const submit = form.handleSubmit((input) =>
    sign.mutate(input, {
      onSuccess: () => setStep("signed"),
      onError: (error) => {
        if (isSigningUnavailable(error)) {
          onUnavailable();
          return;
        }
        if (error instanceof ApiError && typeof error.details?.attemptsLeft === "number")
          setAttemptsLeft(error.details.attemptsLeft);
      },
    }),
  );
  const error = otp.error ?? sign.error;
  // 429 CONTRACT_OTP_LOCKED: no code is issued until Sales extend the deadline, so none is asked for.
  const locked = isOtpLocked(otp.error) || isOtpLocked(sign.error);
  const refusal = error ? <ContractSigningError error={error} orderId={contract.orderId} /> : null;
  const { title, said } = STEPS[step];
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose();
      }}
    >
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto sm:max-w-xl"
        showCloseButton={!pending}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="tabular-nums">
            {contract.contractNumber} · {said}
          </DialogDescription>
        </DialogHeader>
        {step === "signed" ? (
          <ContractSignedStep
            contract={contract}
            signer={{ name: form.getValues("signerName"), title: form.getValues("signerTitle") }}
            onClose={onClose}
          />
        ) : (
          <form onSubmit={submit} noValidate>
            <fieldset disabled={pending} className="grid gap-5">
              {step === "consent" ? (
                <ContractConsentStep
                  contract={contract}
                  form={form}
                  pending={pending}
                  locked={locked}
                  onContinue={sendOtp}
                  onClose={onClose}
                >
                  {refusal}
                </ContractConsentStep>
              ) : otp.data ? (
                <ContractOtpStep
                  otp={otp.data}
                  form={form}
                  attemptsLeft={attemptsLeft}
                  pending={pending}
                  locked={locked}
                  expiredByServer={
                    sign.error instanceof ApiError && sign.error.code === "CONTRACT_OTP_EXPIRED"
                  }
                  onResend={sendOtp}
                >
                  {refusal}
                </ContractOtpStep>
              ) : (
                <p role="status">Đang gửi mã xác thực…</p>
              )}
            </fieldset>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
