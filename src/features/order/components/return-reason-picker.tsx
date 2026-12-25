"use client";

import Image from "next/image";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { RETURN_REASON_LABEL, type CustomerReturnReason } from "@/lib/returns";

/**
 * Each fault on our own sample goods, as on the public page of returns: a look is quicker than reading what it is called.
 * `fit`: the photographs keep room round the goods for their shade, which goes over the edges here.
 */
const FAULT: Partial<
  Record<
    CustomerReturnReason,
    {
      pictures: readonly string[];
      fit: string;
      /** The first picture is what was ordered and did not come. */
      absent?: boolean;
    }
  >
> = {
  PRINT_DEFECT: { pictures: ["/print/product-cup-kraft-slipped.webp"], fit: "scale-[1.28]" },
  DESIGN_MISMATCH: {
    pictures: ["/print/cup-front-noel.webp", "/print/cup-front-thuong.webp"],
    fit: "translate-x-[3%] translate-y-[2%] scale-[1.12]",
  },
  DAMAGED_IN_TRANSIT: { pictures: ["/print/product-cup-kraft-dented.webp"], fit: "scale-[1.28]" },
  WRONG_ITEM: {
    pictures: ["/print/product-cup-kraft.webp", "/print/product-bag-kraft-brown.webp"],
    fit: "scale-[1.28]",
    absent: true,
  },
};

function Fault({
  pictures,
  fit,
  absent = false,
}: {
  pictures: readonly string[];
  fit: string;
  absent?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      {...onTone("clear")}
      className={cn(
        "bg-bg-surface flex h-44 overflow-hidden rounded-[var(--r-sm)]",
        pictures.length > 1 && "px-3 xl:px-5",
      )}
    >
      {pictures.map((src, index) => (
        <span
          key={src}
          className={cn("relative min-w-0 flex-1", absent && index === 0 && "opacity-35")}
        >
          <Image
            src={src}
            alt=""
            fill
            sizes="(min-width: 64rem) 16vw, 50vw"
            className={cn("object-contain", fit)}
          />
        </span>
      ))}
    </span>
  );
}

/** What is wrong with the goods, one of a few plain faults; "Khác" has no picture and stands under them. */
export function ReturnReasonPicker({
  reasons,
  value,
  onChange,
  disabled,
  errorId,
}: {
  reasons: readonly CustomerReturnReason[];
  value: CustomerReturnReason | undefined;
  onChange: (reason: string) => void;
  disabled: boolean;
  /** The id of what is wrong with the choice, while something is. */
  errorId?: string | undefined;
}) {
  const idOf = (reason: CustomerReturnReason) => `return-reason-${reason}`;
  return (
    <RadioGroup
      value={value ?? ""}
      onValueChange={onChange}
      aria-label="Lỗi của hàng"
      aria-invalid={errorId ? true : undefined}
      aria-describedby={errorId}
      disabled={disabled}
      className="grid grid-cols-2 gap-x-3 gap-y-6 lg:grid-cols-4"
    >
      {reasons.map((reason) => {
        const fault = FAULT[reason];
        const choice = <RadioGroupItem id={idOf(reason)} value={reason} className="mt-0.5" />;
        const name = (
          <span className="min-w-0 pr-3 text-pretty">{RETURN_REASON_LABEL[reason]}</span>
        );
        return fault ? (
          <label key={reason} htmlFor={idOf(reason)} className="group block cursor-pointer">
            <span className="group-has-[[data-state=checked]]:ring-ink-primary group-has-[[data-state=checked]]:ring-offset-bg-surface m-press block rounded-[var(--r-sm)] group-has-[[data-state=checked]]:ring-2 group-has-[[data-state=checked]]:ring-offset-2">
              <Fault {...fault} />
            </span>
            <span className="text-note mt-3 flex items-start gap-3 font-semibold">
              {choice}
              {name}
            </span>
          </label>
        ) : (
          <label
            key={reason}
            htmlFor={idOf(reason)}
            className="text-note col-span-full flex min-h-11 cursor-pointer items-center gap-3 font-semibold"
          >
            {choice}
            {name}
          </label>
        );
      })}
    </RadioGroup>
  );
}
