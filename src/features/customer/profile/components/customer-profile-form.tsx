"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, LoaderCircle, RefreshCw } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Alert } from "@/components/shared/Alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/shared/Toast";
import { ApiError } from "@/lib/api/error";

import {
  customerProfileFormSchema,
  type CustomerProfile,
  type CustomerProfileFormValues,
} from "../schemas";
import { useCustomerProfile } from "../queries";
import { useUpdateCustomerProfile } from "../mutations";

function formValues(profile: CustomerProfile): CustomerProfileFormValues {
  return { fullName: profile.fullName, phone: profile.phone ?? "" };
}

function isCustomerNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.code === "CUSTOMER_NOT_FOUND";
}

export function CustomerProfileForm() {
  const profileQuery = useCustomerProfile();
  const updateMutation = useUpdateCustomerProfile();
  const [serverError, setServerError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [reloadError, setReloadError] = useState(false);
  const [isReloading, setIsReloading] = useState(false);
  // Keep the version paired with the server snapshot used to reset the form.
  const baseVersion = useRef<CustomerProfile["version"] | null>(null);
  const form = useForm<CustomerProfileFormValues>({
    resolver: zodResolver(customerProfileFormSchema),
    defaultValues: { fullName: "", phone: "" },
    mode: "onBlur",
  });

  useEffect(() => {
    if (profileQuery.data && !form.formState.isDirty) {
      form.reset(formValues(profileQuery.data));
      baseVersion.current = profileQuery.data.version;
    }
  }, [form, form.formState.isDirty, profileQuery.data]);

  const reloadLatest = async () => {
    if (isReloading || profileQuery.isFetching) return;
    setIsReloading(true);
    try {
      const result = await profileQuery.refetch();
      if (!result.isSuccess) {
        setReloadError(true);
        return;
      }
      form.reset(formValues(result.data));
      baseVersion.current = result.data.version;
      setConflict(false);
      setReloadError(false);
      setServerError(null);
    } catch {
      setReloadError(true);
    } finally {
      setIsReloading(false);
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) =>
    form.handleSubmit((values) => {
      if (
        !profileQuery.data ||
        baseVersion.current === null ||
        updateMutation.isPending ||
        conflict
      )
        return;
      setServerError(null);
      setConflict(false);

      updateMutation.mutate(
        {
          fullName: values.fullName.trim(),
          phone: values.phone.trim() || null,
          version: baseVersion.current,
        },
        {
          onSuccess: (profile) => {
            form.reset(formValues(profile));
            baseVersion.current = profile.version;
            toast.success("Đã cập nhật thông tin tài khoản");
          },
          onError: (error) => {
            if (error.code === "OPTIMISTIC_LOCK") {
              setConflict(true);
              return;
            }

            const fieldErrors = error.fieldErrors ?? {};
            let mappedFieldError = false;
            for (const field of ["fullName", "phone"] as const) {
              const message = fieldErrors[field];
              if (message) {
                form.setError(field, { type: "server", message });
                mappedFieldError = true;
              }
            }
            if (
              !mappedFieldError ||
              Object.keys(fieldErrors).some((field) => !["fullName", "phone"].includes(field))
            ) {
              setServerError(error.message);
            }
          },
        },
      );
    })(event);

  if (profileQuery.isLoading) {
    return (
      <div role="status" aria-label="Đang tải thông tin tài khoản" className="space-y-4">
        <div className="bg-bg-muted h-6 w-48 animate-pulse rounded" />
        <div className="bg-bg-muted h-12 animate-pulse rounded-[var(--r-lg)]" />
        <div className="bg-bg-muted h-12 animate-pulse rounded-[var(--r-lg)]" />
      </div>
    );
  }

  if (profileQuery.error && !profileQuery.data) {
    if (isCustomerNotFound(profileQuery.error)) {
      return (
        <Alert tone="warning" title="Chưa có hồ sơ khách hàng">
          Tài khoản đăng nhập chưa được liên kết với hồ sơ khách hàng.
        </Alert>
      );
    }

    return (
      <Alert tone="danger" title="Không tải được thông tin tài khoản">
        <div className="flex flex-wrap items-center gap-3">
          <span>Vui lòng thử lại.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-11 rounded-[var(--r-md)] px-4"
            onClick={() => void profileQuery.refetch()}
          >
            <RefreshCw className="size-4" /> Thử lại
          </Button>
        </div>
      </Alert>
    );
  }

  if (!profileQuery.data) return null;

  return (
    <section className="bg-bg-surface border-border-default rounded-[var(--r-lg)] border p-[var(--card-pad)] shadow-[var(--card-shadow)]">
      <div className="mb-4">
        <h2 className="font-display text-ink-primary text-base font-semibold">Thông tin liên hệ</h2>
        <p className="text-ink-secondary mt-0.5 text-sm">
          Người đặt hàng và số điện thoại Sale gọi khi cần.
        </p>
      </div>

      {conflict && (
        <Alert tone="warning" title="Thông tin đã thay đổi ở nơi khác" className="mb-5">
          <div className="flex flex-wrap items-center gap-3">
            <span>Hãy tải dữ liệu mới nhất trước khi lưu tiếp.</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-11 rounded-[var(--r-md)] px-4"
              disabled={isReloading || profileQuery.isFetching}
              aria-busy={isReloading}
              onClick={() => void reloadLatest()}
            >
              {isReloading ? (
                <>
                  <LoaderCircle className="size-4 animate-spin" />
                  <span role="status">Đang tải lại...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="size-4" /> Tải lại dữ liệu
                </>
              )}
            </Button>
          </div>
        </Alert>
      )}

      {reloadError && (
        <Alert tone="danger" title="Không thể tải dữ liệu mới nhất" className="mb-5">
          <span role="alert">Bản nháp của bạn vẫn được giữ nguyên. Vui lòng thử lại.</span>
        </Alert>
      )}

      {serverError && (
        <Alert tone="danger" title="Không thể lưu thông tin" className="mb-5">
          {serverError}
        </Alert>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-2">
            {/* BE Customer.fullName: for a business the shop onboarded it is the business name (the
                contact's own name stays on their login account, Customer.onboard), so it is not
                "Họ và tên" (UI/UX 27/11, sf-02). */}
            <Label htmlFor="customer-profile-full-name">Tên khách hàng</Label>
            <Input
              id="customer-profile-full-name"
              className="h-11"
              autoComplete="organization"
              aria-invalid={Boolean(form.formState.errors.fullName)}
              aria-describedby={
                form.formState.errors.fullName
                  ? "customer-profile-full-name-hint customer-profile-full-name-error"
                  : "customer-profile-full-name-hint"
              }
              {...form.register("fullName")}
            />
            <p id="customer-profile-full-name-hint" className="text-ink-tertiary text-xs">
              Tên công ty, cửa hàng hoặc tên của bạn, hiện trên báo giá và đơn hàng.
            </p>
            {form.formState.errors.fullName?.message && (
              <p
                id="customer-profile-full-name-error"
                className="text-danger-ink text-sm"
                role="alert"
              >
                {form.formState.errors.fullName.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="customer-profile-email">Email</Label>
            <Input
              id="customer-profile-email"
              className="h-11"
              value={profileQuery.data.email}
              readOnly
              aria-readonly="true"
            />
            <p className="text-ink-tertiary text-xs">
              Email là định danh đăng nhập và chưa thể thay đổi.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="customer-profile-phone">Số điện thoại</Label>
            <Input
              id="customer-profile-phone"
              className="h-11"
              type="tel"
              autoComplete="tel"
              aria-invalid={Boolean(form.formState.errors.phone)}
              aria-describedby={
                form.formState.errors.phone ? "customer-profile-phone-error" : undefined
              }
              {...form.register("phone")}
            />
            {form.formState.errors.phone?.message && (
              <p id="customer-profile-phone-error" className="text-danger-ink text-sm" role="alert">
                {form.formState.errors.phone.message}
              </p>
            )}
          </div>
        </div>

        <div className="border-border-default flex flex-wrap items-center gap-3 border-t pt-4">
          <Button
            type="submit"
            disabled={updateMutation.isPending || conflict}
            className="h-11 rounded-[var(--r-md)] px-5"
          >
            {updateMutation.isPending && <LoaderCircle className="size-4 animate-spin" />}
            {updateMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
          </Button>
          {updateMutation.isSuccess && !form.formState.isDirty && !conflict && (
            <span
              className="text-positive-ink inline-flex items-center gap-1.5 text-sm"
              role="status"
            >
              <CheckCircle2 className="size-4" /> Đã lưu
            </span>
          )}
          {updateMutation.isError &&
            updateMutation.error.code !== "OPTIMISTIC_LOCK" &&
            !serverError && (
              <span
                className="text-danger-ink inline-flex items-center gap-1.5 text-sm"
                role="alert"
              >
                <AlertCircle className="size-4" /> Có lỗi khi lưu
              </span>
            )}
        </div>
      </form>
    </section>
  );
}
