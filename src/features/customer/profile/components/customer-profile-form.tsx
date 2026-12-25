"use client";

import { Notice } from "@/components/storefront/desk/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { FieldError } from "../../shared/field-error";
import { useContactForm } from "../use-contact-form";

/** The two details the customer keeps themselves, as fields; the e-mail they sign in with is not one of them. */
export function CustomerProfileForm({ onClose }: { onClose: () => void }) {
  const { form, saving, conflict, refusal, reloading, reloadFailed, takeLatest, submit } =
    useContactForm(onClose);
  const { errors } = form.formState;

  return (
    <form onSubmit={submit} noValidate className="mt-4 max-w-[30rem] space-y-5">
      {conflict ? (
        <Notice
          urgent
          title="Thông tin đã thay đổi ở nơi khác"
          retryLabel="Tải lại dữ liệu"
          retrying={reloading}
          onRetry={takeLatest}
        >
          Quý khách tải dữ liệu mới nhất trước khi lưu tiếp.
        </Notice>
      ) : null}
      {reloadFailed ? (
        <Notice urgent title="Không thể tải dữ liệu mới nhất">
          Những gì Quý khách đã nhập vẫn còn. Vui lòng thử lại.
        </Notice>
      ) : null}
      {refusal ? (
        <Notice urgent title="Không thể lưu thông tin">
          {refusal}
        </Notice>
      ) : null}

      <div className="grid gap-2">
        {/* BE Customer.fullName: for a business the shop onboarded it is the business name (the contact's own name stays
            on their login account, Customer.onboard), so it is not "Họ và tên" (UI/UX 27/11, sf-02). */}
        <Label htmlFor="customer-profile-full-name">Tên khách hàng</Label>
        {/* The button that opened the fields is gone: whoever types goes on in the first of them. */}
        <Input
          autoFocus
          id="customer-profile-full-name"
          autoComplete="organization"
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={
            errors.fullName
              ? "customer-profile-full-name-hint customer-profile-full-name-error"
              : "customer-profile-full-name-hint"
          }
          {...form.register("fullName")}
        />
        <p id="customer-profile-full-name-hint" className="text-note text-ink-secondary">
          Tên công ty, cửa hàng hoặc tên của Quý khách.
        </p>
        <FieldError id="customer-profile-full-name-error" message={errors.fullName?.message} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="customer-profile-phone">Số điện thoại</Label>
        <Input
          id="customer-profile-phone"
          type="tel"
          autoComplete="tel"
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={errors.phone ? "customer-profile-phone-error" : undefined}
          {...form.register("phone")}
        />
        <FieldError id="customer-profile-phone-error" message={errors.phone?.message} />
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving || conflict}>
          {saving ? "Đang lưu…" : "Lưu thay đổi"}
        </Button>
        <Button type="button" variant="ghost" disabled={saving} onClick={onClose}>
          Hủy
        </Button>
      </div>
    </form>
  );
}
