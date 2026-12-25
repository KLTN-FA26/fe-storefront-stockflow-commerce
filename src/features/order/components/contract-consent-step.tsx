"use client";

import { useWatch } from "react-hook-form";

import { DialogFacts } from "@/components/storefront/desk/dialog-facts";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DialogFooter } from "@/components/ui/dialog";
import { formatMoney } from "@/lib/format/money";

import { ELECTRONIC_CONSENT, type SigningInput } from "../contract-signing-schemas";

import { ContractDownloadButton } from "./contract-download-button";
import { ContractSignerFields } from "./contract-signer-fields";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import type { Contract } from "../contract-schemas";

function Confirm({
  form,
  name,
  children,
}: {
  form: UseFormReturn<SigningInput>;
  name: "read" | "consent";
  children: ReactNode;
}) {
  const checked = useWatch({ control: form.control, name });
  return (
    <label className="text-note flex min-h-11 cursor-pointer items-start gap-3 py-2.5 text-pretty">
      <Checkbox
        checked={checked}
        aria-invalid={form.formState.errors[name] ? true : undefined}
        onCheckedChange={(value) => form.setValue(name, value === true, { shouldValidate: true })}
      />
      <span>{children}</span>
    </label>
  );
}

/** The first step of signing: what is being signed, the paper itself, who signs, and the two things the signer states. */
export function ContractConsentStep({
  contract,
  form,
  pending,
  locked,
  onContinue,
  onClose,
  children,
}: {
  contract: Contract;
  form: UseFormReturn<SigningInput>;
  pending: boolean;
  /** 429 CONTRACT_OTP_LOCKED: no code is issued until Sales extend the deadline, so none is asked for. */
  locked: boolean;
  onContinue: () => void;
  onClose: () => void;
  /** Why the last try was refused, over the buttons. */
  children?: ReactNode;
}) {
  const { errors } = form.formState;
  const onSigning = contract.paymentPlan.find(({ milestone }) => milestone === "ON_SIGNING");
  return (
    <>
      <DialogFacts
        facts={[
          { name: "Giá trị hợp đồng", value: formatMoney(contract.totals.totalAmount) },
          onSigning ? { name: "Thanh toán khi ký", value: formatMoney(onSigning.amount) } : null,
        ]}
      />
      <ContractDownloadButton
        orderId={contract.orderId}
        contractNumber={contract.contractNumber}
        label="Tải hợp đồng PDF"
      />
      <ContractSignerFields register={form.register} errors={errors} />
      <div>
        <Confirm form={form} name="read">
          Tôi đã đọc và hiểu nội dung hợp đồng.
        </Confirm>
        <Confirm form={form} name="consent">
          {ELECTRONIC_CONSENT}.
        </Confirm>
        {errors.read || errors.consent ? (
          <p role="alert" className="text-danger-ink text-note">
            Vui lòng xác nhận đã đọc và đồng ý ký điện tử.
          </p>
        ) : null}
      </div>
      {children}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Quay lại
        </Button>
        <Button type="button" disabled={locked || pending} onClick={onContinue}>
          {pending ? "Đang gửi mã…" : "Gửi mã xác thực"}
        </Button>
      </DialogFooter>
    </>
  );
}
