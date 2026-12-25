"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { cta } from "@/components/storefront/cta";
import { CompanyFrame } from "@/components/storefront/desk/company-frame";
import { Notice } from "@/components/storefront/desk/notice";
import { PageNotice } from "@/components/storefront/page-notice";
import { STORE_ROUTES } from "@/constants";
import type { ApiError } from "@/lib/api/error";

import { useCreateAddress, useUpdateAddress } from "../mutations";
import { useAddressBook } from "../queries";
import { toSaveAddressRequest } from "../selectors";
import type { AddressFormValues } from "../types";
import { AddressForm } from "./address-form";
import { AddressFormSkeleton, AddressLoadError } from "./address-book-states";

/** Create (no `addressId`) or edit an address of the signed-in customer. */
export function AddressEditor({ addressId }: { addressId?: string }) {
  const router = useRouter();
  const { customerId, addresses, isLoading, isFetching, error, refetch } = useAddressBook();
  const createMutation = useCreateAddress();
  const updateMutation = useUpdateAddress();
  const mutation = addressId ? updateMutation : createMutation;
  // Bumped after an OPTIMISTIC_LOCK reload to remount the form on the latest snapshot.
  const [formKey, setFormKey] = useState(0);
  const [conflict, setConflict] = useState(false);

  const snapshot = addressId ? addresses?.find((a) => a.addressId === addressId) : undefined;

  const reloadAfterConflict = async () => {
    setConflict(true);
    await refetch();
    setFormKey((key) => key + 1);
  };

  const submit = (values: AddressFormValues, version: number | null) => {
    if (!customerId) return;
    setConflict(false);
    const options = {
      onSuccess: () => router.push(STORE_ROUTES.account.addresses),
      onError: (err: ApiError) => {
        if (err.code === "OPTIMISTIC_LOCK") void reloadAfterConflict();
      },
    };
    const body = toSaveAddressRequest(values, version);
    if (addressId) updateMutation.mutate({ customerId, addressId, body }, options);
    else createMutation.mutate({ customerId, body }, options);
  };

  const serverError =
    mutation.error && mutation.error.code !== "OPTIMISTIC_LOCK" ? mutation.error : null;

  return (
    <CompanyFrame title={addressId ? "Sửa địa chỉ" : "Thêm địa chỉ"}>
      {isLoading ? (
        <AddressFormSkeleton />
      ) : error && !addresses ? (
        <AddressLoadError error={error} onRetry={() => void refetch()} retrying={isFetching} />
      ) : addressId && !snapshot ? (
        <PageNotice
          title="Không tìm thấy địa chỉ"
          action={
            <Link href={STORE_ROUTES.account.addresses} className={cta()}>
              Về sổ địa chỉ
            </Link>
          }
        >
          Địa chỉ này không còn trong sổ của Quý khách, có thể đã bị xóa.
        </PageNotice>
      ) : (
        <AddressForm
          key={formKey}
          snapshot={snapshot}
          onSubmit={submit}
          isSubmitting={mutation.isPending}
          serverError={serverError}
          notice={
            conflict ? (
              <Notice urgent title="Địa chỉ đã thay đổi ở nơi khác">
                {isFetching
                  ? "Đang tải lại bản mới nhất…"
                  : "Bản mới nhất đã thay cho những gì Quý khách vừa nhập. Vui lòng kiểm tra rồi lưu lại."}
              </Notice>
            ) : null
          }
        />
      )}
    </CompanyFrame>
  );
}
