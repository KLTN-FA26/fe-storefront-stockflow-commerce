import { cn } from "@/lib/cn";

import type { LeadFormInput } from "../schemas";
import type { FieldErrors } from "react-hook-form";

/** Every field that may be refused, in the order of the form, with the id it is found by. */
const PLACES: readonly (readonly [keyof LeadFormInput, id: string, label: string])[] = [
  ["companyName", "lead-company", "Tên doanh nghiệp"],
  ["taxCode", "lead-tax-code", "Mã số thuế"],
  ["province", "lead-province", "Tỉnh/Thành phố"],
  ["contactName", "lead-contact", "Họ và tên"],
  ["contactTitle", "lead-title", "Chức vụ"],
  ["phone", "lead-phone", "Số điện thoại"],
  ["email", "lead-email", "Email"],
  ["monthlyVolume", "lead-volume", "Số lượng dự kiến mỗi tháng"],
  ["note", "lead-note", "Ghi chú"],
  ["consent", "lead-consent", "Đồng ý xử lý dữ liệu"],
];

function goTo(id: string) {
  const place = document.getElementById(id);
  // The province is a picker of its own inside its place.
  (place?.querySelector<HTMLElement>("[role=combobox]") ?? place)?.focus();
}

/**
 * What is still to be filled in or put right, next to the button that was pressed: the fields themselves may be out of
 * the window by then. The region is always there, so its words are spoken when they come.
 */
export function LeadErrors({ errors }: { errors: FieldErrors<LeadFormInput> }) {
  const open = PLACES.filter(([name]) => errors[name]);
  return (
    <div aria-live="polite" className={cn(open.length === 0 && "sr-only")}>
      {open.length > 0 ? (
        <>
          <p className="text-danger-ink text-support font-semibold">
            Còn {open.length} mục cần điền hoặc sửa
          </p>
          <ul className="mt-1 flex flex-wrap gap-x-5">
            {open.map(([name, id, label]) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => goTo(id)}
                  className="m-link text-note inline-flex min-h-8 items-center underline underline-offset-4"
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
