"use client";

import { useEffect, useRef, useState } from "react";

import { Notice } from "@/components/storefront/desk/notice";
import { Facts } from "@/components/storefront/desk/paper";
import { Button } from "@/components/ui/button";
import { hasErrorCode } from "@/lib/api/describe-error";
import { formatPhone } from "@/lib/format/phone";

import { FactsSkeleton } from "../../shared/facts-skeleton";
import { useCustomerProfile } from "../queries";
import { CustomerProfileForm } from "./customer-profile-form";

/**
 * How the customer is reached: read first, and turned into fields where it stands by "Sửa". Beside the company's legal
 * details it is a column of its own; for a customer who has none yet it takes the whole width, its facts side by side.
 */
export function ContactDetails() {
  const { data: profile, error, isFetching, refetch } = useCustomerProfile();
  const [editing, setEditing] = useState(false);
  const edit = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  // Back from the fields one stands where one left.
  useEffect(() => {
    if (wasEditing.current && !editing) edit.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  return (
    <section aria-labelledby="contact-heading" className="@container only:col-span-full">
      <div className="flex min-h-11 items-center justify-between gap-6">
        <h2 id="contact-heading" className="text-sub font-semibold">
          Liên hệ
        </h2>
        {profile && !editing ? (
          <Button
            ref={edit}
            type="button"
            variant="outline"
            aria-label="Sửa thông tin liên hệ"
            onClick={() => setEditing(true)}
          >
            Sửa
          </Button>
        ) : null}
      </div>
      {!profile ? (
        error ? (
          hasErrorCode(error, "CUSTOMER_NOT_FOUND") ? (
            <Notice className="mt-4" title="Chưa có hồ sơ khách hàng">
              Tài khoản đăng nhập này chưa được nối với hồ sơ khách hàng nào.
            </Notice>
          ) : (
            <Notice
              urgent
              className="mt-4"
              title="Chưa tải được thông tin liên hệ"
              retrying={isFetching}
              onRetry={() => void refetch()}
            />
          )
        ) : (
          <div className="mt-4">
            <FactsSkeleton label="Đang tải thông tin liên hệ" lines={3} />
          </div>
        )
      ) : editing ? (
        <CustomerProfileForm onClose={() => setEditing(false)} />
      ) : (
        <Facts
          size="md"
          className="mt-4 flex-col gap-y-4 @[40rem]:grid @[40rem]:grid-cols-[repeat(3,auto)] @[40rem]:justify-start @[40rem]:gap-x-10"
          facts={[
            { name: "Tên khách hàng", value: profile.fullName },
            {
              name: "Số điện thoại",
              value: profile.phone ? formatPhone(profile.phone) : "Chưa có",
            },
            {
              name: "Email",
              value: <span className="break-all">{profile.email}</span>,
              note: "Dùng để đăng nhập, chưa thể thay đổi",
            },
          ]}
        />
      )}
    </section>
  );
}
