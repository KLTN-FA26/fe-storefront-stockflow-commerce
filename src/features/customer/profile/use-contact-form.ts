import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";

import { toast } from "@/components/shared/Toast";
import { describeBeRefusal } from "@/lib/api/describe-error";

import { useUpdateCustomerProfile } from "./mutations";
import { useCustomerProfile } from "./queries";
import {
  customerProfileFormSchema,
  type CustomerProfile,
  type CustomerProfileFormValues,
} from "./schemas";

const FIELDS = ["fullName", "phone"] as const;

const formValues = (profile: CustomerProfile): CustomerProfileFormValues => ({
  fullName: profile.fullName,
  phone: profile.phone ?? "",
});

/**
 * The customer's own two details being changed. A draft stays tied to the version it was started from: when somebody else
 * saved meanwhile the BE refuses it (`OPTIMISTIC_LOCK`), and nothing is sent again until the newest data has been taken.
 */
export function useContactForm(onSaved: () => void) {
  const profile = useCustomerProfile();
  const update = useUpdateCustomerProfile();
  const [conflict, setConflict] = useState(false);
  const [reloading, setReloading] = useState(false);
  // Said until a later try succeeds: trying again must not make the notice, and the page under it, jump.
  const [reloadFailed, setReloadFailed] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const baseVersion = useRef<CustomerProfile["version"] | null>(null);
  const form = useForm<CustomerProfileFormValues>({
    resolver: zodResolver(customerProfileFormSchema),
    defaultValues: { fullName: "", phone: "" },
    mode: "onBlur",
  });
  const { isDirty } = form.formState;

  useEffect(() => {
    if (!profile.data || isDirty) return;
    form.reset(formValues(profile.data));
    baseVersion.current = profile.data.version;
  }, [form, isDirty, profile.data]);

  const takeLatest = async () => {
    if (reloading || profile.isFetching) return;
    setReloading(true);
    const latest = await profile.refetch();
    setReloading(false);
    // A failed read keeps the earlier data in the cache: only a success may replace the draft.
    setReloadFailed(!latest.isSuccess);
    if (!latest.isSuccess) return;
    form.reset(formValues(latest.data));
    baseVersion.current = latest.data.version;
    setConflict(false);
    setRefusal(null);
  };

  const save = (values: CustomerProfileFormValues) => {
    if (baseVersion.current === null || update.isPending || conflict) return;
    setRefusal(null);
    update.mutate(
      {
        fullName: values.fullName.trim(),
        phone: values.phone.trim() || null,
        version: baseVersion.current,
      },
      {
        onSuccess: (saved) => {
          form.reset(formValues(saved));
          toast.success("Đã lưu thông tin liên hệ");
          onSaved();
        },
        onError: (error) => {
          if (error.code === "OPTIMISTIC_LOCK") return setConflict(true);
          const said = error.fieldErrors ?? {};
          for (const field of FIELDS)
            if (said[field]) form.setError(field, { type: "server", message: said[field] });
          const known = FIELDS.some((field) => said[field]);
          const other = Object.keys(said).some((field) => !FIELDS.some((one) => one === field));
          if (!known || other) setRefusal(describeBeRefusal(error));
        },
      },
    );
  };

  return {
    form,
    saving: update.isPending,
    conflict,
    refusal,
    reloading: reloading || profile.isFetching,
    reloadFailed,
    takeLatest: () => void takeLatest(),
    submit: (event: FormEvent<HTMLFormElement>) => void form.handleSubmit(save)(event),
  };
}
