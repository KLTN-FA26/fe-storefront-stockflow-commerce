"use client";

import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { CompanyFrame } from "@/components/storefront/desk/company-frame";
import { PageNotice } from "@/components/storefront/page-notice";
import { STORE_ROUTES } from "@/constants";

import { useDeleteAddress, useSetDefaultAddress } from "../mutations";
import { useAddressBook } from "../queries";
import { EMPTY_ADDRESS_FORM } from "../selectors";
import { AddressBook } from "./address-book";
import { AddressListSkeleton, AddressLoadError, AddressStaleNotice } from "./address-book-states";
import { LabelPaper } from "./address-preview";

const NEW_ADDRESS_HREF = `${STORE_ROUTES.account.addresses}/new`;

export function AddressBookScreen() {
  const { customerId, addresses, isLoading, isFetching, error, refetch } = useAddressBook();
  const deleteMutation = useDeleteAddress();
  const setDefaultMutation = useSetDefaultAddress();
  const busy = deleteMutation.isPending || setDefaultMutation.isPending;
  const hasAddresses = !!addresses && addresses.length > 0;

  return (
    <CompanyFrame
      title="Sổ địa chỉ"
      head={
        hasAddresses || isLoading ? (
          <div className="flex flex-wrap items-end justify-between gap-x-14 gap-y-5">
            <p className="text-support max-w-[38em] text-pretty">
              Địa chỉ giao hàng mặc định được chọn sẵn khi Quý khách yêu cầu báo giá. Sửa hoặc xóa
              địa chỉ không làm thay đổi các đơn hàng đã đặt.
            </p>
            {hasAddresses ? (
              <Link href={NEW_ADDRESS_HREF} className={cta()}>
                Thêm địa chỉ
              </Link>
            ) : null}
          </div>
        ) : null
      }
    >
      <div className="space-y-8">
        {error && addresses ? (
          <AddressStaleNotice error={error} onRetry={() => void refetch()} retrying={isFetching} />
        ) : null}
        {isLoading ? (
          <AddressListSkeleton />
        ) : error && !addresses ? (
          <AddressLoadError error={error} onRetry={() => void refetch()} retrying={isFetching} />
        ) : !hasAddresses ? (
          <NoAddresses />
        ) : customerId ? (
          <AddressBook
            addresses={addresses}
            busy={busy}
            onDelete={(addressId) => deleteMutation.mutate({ customerId, addressId })}
            onSetDefault={(addressId) => setDefaultMutation.mutate({ customerId, addressId })}
          />
        ) : null}
      </div>
    </CompanyFrame>
  );
}

/** Beside the words lies the label the first address will be written on, where the next page has it. */
function NoAddresses() {
  return (
    <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_28.5rem]">
      <PageNotice
        title="Sổ địa chỉ đang trống"
        action={
          <Link href={NEW_ADDRESS_HREF} className={cta()}>
            Thêm địa chỉ đầu tiên
          </Link>
        }
      >
        Lưu nơi nhận hàng một lần, những lần đặt in sau Quý khách chỉ cần chọn.
      </PageNotice>
      <div className="relative lg:-mt-32">
        <LabelPaper address={EMPTY_ADDRESS_FORM} />
      </div>
    </div>
  );
}
