"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useController, useForm } from "react-hook-form";

import { SearchableCombobox, type ComboboxOption } from "@/components/shared";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";

import { FieldError } from "../../shared/field-error";
import { OWNER_CHANGE_REQUEST_REASON_LABELS } from "../lifecycle";
import { describeOwnerChangeRequestError, useSubmitOwnerChangeRequest } from "../mutations";
import { useMySalesOptions } from "../queries";
import {
  OWNER_CHANGE_REQUEST_REASONS,
  ownerChangeRequestFormSchema,
  toOwnerChangeRequest,
  type OwnerChangeRequestFormInput,
  type OwnerChangeRequestFormValues,
} from "../schemas";

/** The "no preference" entry of the list of people; sent as no `preferredSalesUserId`. */
const NO_PREFERENCE: ComboboxOption = { value: "none", label: "Ai cũng được" };

/** The form, mounted only while the dialog is open: each opening starts empty. */
function RequestForm({ onClose }: { onClose: () => void }) {
  const submit = useSubmitOwnerChangeRequest();
  // Optional: the list is offered only when the BE answers it (D11, KE-HOACH §10.5).
  const people = useMySalesOptions().data ?? [];
  const { control, register, handleSubmit, formState } = useForm<
    OwnerChangeRequestFormInput,
    unknown,
    OwnerChangeRequestFormValues
  >({
    resolver: zodResolver(ownerChangeRequestFormSchema),
    defaultValues: { note: "", preferredSalesUserId: "" },
  });
  const reason = useController({ control, name: "reason" });
  const preferred = useController({ control, name: "preferredSalesUserId" });
  const { errors } = formState;
  const send = handleSubmit((values) =>
    submit.mutate(toOwnerChangeRequest(values), { onSuccess: onClose }),
  );

  return (
    <form onSubmit={send} noValidate className="grid gap-5">
      <DialogHeader>
        <DialogTitle>Đổi người hỗ trợ</DialogTitle>
        <DialogDescription>
          Quản lý kinh doanh xem xét và báo kết quả cho Quý khách. Người đang hỗ trợ không thấy yêu
          cầu này trước khi có quyết định.
        </DialogDescription>
      </DialogHeader>

      <fieldset>
        <legend className="text-note mb-1 font-semibold">Lý do</legend>
        <RadioGroup
          value={reason.field.value ?? ""}
          onValueChange={reason.field.onChange}
          aria-invalid={errors.reason ? true : undefined}
          aria-describedby={errors.reason ? "owner-change-reason-error" : undefined}
          className="gap-0"
        >
          {OWNER_CHANGE_REQUEST_REASONS.map((value) => (
            <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3">
              <RadioGroupItem value={value} />
              {OWNER_CHANGE_REQUEST_REASON_LABELS[value]}
            </label>
          ))}
        </RadioGroup>
        <FieldError id="owner-change-reason-error" message={errors.reason?.message} />
      </fieldset>

      <div className="grid gap-2">
        <Label htmlFor="owner-change-note">Ghi chú</Label>
        <Textarea
          id="owner-change-note"
          rows={3}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={errors.note ? "owner-change-note-error" : undefined}
          {...register("note")}
        />
        <FieldError id="owner-change-note-error" message={errors.note?.message} />
      </div>

      {people.length > 0 ? (
        <SearchableCombobox
          label="Người Quý khách muốn làm việc cùng"
          value={preferred.field.value || NO_PREFERENCE.value}
          options={[NO_PREFERENCE, ...people.map((o) => ({ value: o.userId, label: o.name }))]}
          onSelect={(option) =>
            preferred.field.onChange(option.value === NO_PREFERENCE.value ? "" : option.value)
          }
        />
      ) : null}

      <FieldError
        message={submit.error ? describeOwnerChangeRequestError(submit.error) : undefined}
      />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={submit.isPending} onClick={onClose}>
          Hủy
        </Button>
        <Button type="submit" disabled={submit.isPending}>
          {submit.isPending ? "Đang gửi…" : "Gửi yêu cầu"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ChangeRequestDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        {open ? <RequestForm onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}
