"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { PdfField } from "@/components/storefront/pdf-field";
import { Button } from "@/components/ui/button";

import { checkContractFile, isSigningUnavailable } from "../contract-signing-api";
import { describeSigningError } from "../contract-signing-rules";
import { pdfInputSchema } from "../contract-signing-schemas";

import type { FileCheck } from "../contract-signing-schemas";
import type { z } from "zod";

/** What the check found. A copy made to be read is the same contract, yet not its original: it says so. */
function Found({ check }: { check: FileCheck }) {
  if (check.matches === undefined) {
    return <p role="status">Chưa có kết quả so tệp. Quý khách vui lòng thử lại sau.</p>;
  }
  return check.matches ? (
    <p role="status" className="text-positive-ink font-semibold">
      {check.file === "VIEW_COPY"
        ? "Đúng là bản để xem và in của hợp đồng này. Bản gốc là tệp đã ký số."
        : check.file === "ORIGINAL"
          ? "Đúng là tệp gốc đã ký số của hợp đồng này."
          : "Tệp khớp với hợp đồng đã ký."}
    </p>
  ) : (
    <p role="status" className="text-danger-ink font-semibold">
      Tệp không khớp với hợp đồng đã ký: đây là một tệp khác, hoặc nội dung đã bị sửa.
    </p>
  );
}

/** Whether a file one holds is the signed contract, to the last byte: the server compares, and keeps nothing of it. */
export function ContractFileCheck({ code }: { code: string }) {
  const [hidden, setHidden] = useState(false);
  const form = useForm<z.input<typeof pdfInputSchema>, unknown, z.output<typeof pdfInputSchema>>({
    resolver: zodResolver(pdfInputSchema),
  });
  const mutation = useMutation({
    mutationFn: (file: File) => checkContractFile(code, file),
    onError: (error) => {
      if (isSigningUnavailable(error)) setHidden(true);
    },
  });
  if (hidden) return null;
  const field = form.register("file");
  return (
    <form
      aria-labelledby="contract-check-heading"
      className="desk-block text-note space-y-4"
      noValidate
      onSubmit={form.handleSubmit(({ file }) => {
        if (file) mutation.mutate(file);
      })}
    >
      <div>
        <h2 id="contract-check-heading" className="text-sub font-semibold">
          Kiểm tra tệp
        </h2>
        <p className="mt-1 text-pretty">
          Chọn tệp hợp đồng Quý khách đang giữ để so với bản đã ký. Chúng tôi không lưu tệp này.
        </p>
      </div>
      <PdfField
        {...field}
        id="contract-check-file"
        label="Tệp PDF, tối đa 20 MB"
        disabled={mutation.isPending}
        error={form.formState.errors.file?.message}
        onChange={(event) => {
          mutation.reset();
          void field.onChange(event);
        }}
      />
      <Button type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? "Đang so tệp…" : "Kiểm tra"}
      </Button>
      {mutation.data ? <Found check={mutation.data} /> : null}
      {mutation.error ? (
        <p role="alert" className="text-danger-ink">
          {describeSigningError(mutation.error)}
        </p>
      ) : null}
    </form>
  );
}
