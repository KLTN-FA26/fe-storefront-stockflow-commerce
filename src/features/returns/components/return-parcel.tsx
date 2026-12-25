import Image from "next/image";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import css from "./return-parcel.module.css";

import type { CustomerReturn } from "@/lib/returns";
import type { ReturnedGoods } from "../goods";

type Destination = Pick<
  CustomerReturn,
  "rmaNumber" | "returnWarehouseName" | "returnWarehouseAddress"
>;

/** The label in one piece, to be pasted wherever the customer orders the transport or prints it. */
export const labelText = (request: Destination): string => {
  const to = [request.returnWarehouseName, request.returnWarehouseAddress]
    .filter(Boolean)
    .join(", ");
  return [to && `Gửi đến: ${to}`, `Số yêu cầu: ${request.rmaNumber}`].filter(Boolean).join("\n");
};

function Label({ request }: { request: Destination }) {
  const { returnWarehouseName: name, returnWarehouseAddress: address } = request;
  return (
    <div
      role="group"
      aria-label="Nhãn dán lên từng thùng"
      className={cn(
        css.label,
        "bg-stock-white text-stock-ink text-note flex flex-col justify-between gap-y-2 px-4 py-3",
      )}
    >
      {name || address ? (
        <div>
          <p>Gửi đến</p>
          {name ? <p className="text-support leading-snug font-semibold">{name}</p> : null}
          {address ? <p className="text-pretty">{address}</p> : null}
        </div>
      ) : null}
      <div className={cn((name || address) && "border-stock-ink/50 border-t pt-1.5")}>
        <p>Số yêu cầu</p>
        <p className="text-support leading-snug font-semibold break-words tabular-nums">
          {request.rmaNumber}
        </p>
      </div>
    </div>
  );
}

/**
 * What the customer has to do, shown: the goods, and the carton they go back in with the label it has to carry, filled in
 * with the warehouse and the number this return is found by.
 */
export function ReturnParcel({
  request,
  goods,
}: {
  request: Destination;
  goods: ReturnedGoods | undefined;
}) {
  return (
    <div className="mb-6 flex gap-3 lg:absolute lg:inset-y-7 lg:right-[var(--page-x)] lg:mb-0 lg:w-[45%]">
      {goods ? (
        <span aria-hidden="true" className="hidden min-w-0 flex-1 lg:block">
          <GoodsPicture
            said={goods.said}
            src={goods.src}
            eager
            sizes="20vw"
            tall={0.82}
            rise={0.08}
            className="h-full rounded-[var(--r-md)]"
          />
        </span>
      ) : null}
      <div
        {...onTone("clear")}
        className={cn(
          css.window,
          "bg-bg-surface aspect-[6/5] min-w-0 flex-[2] rounded-[var(--r-md)] lg:aspect-auto",
        )}
      >
        <Image
          src="/print/process-carton.webp"
          alt=""
          width={1500}
          height={1138}
          loading="eager"
          sizes="(min-width: 64rem) 40vw, 125vw"
          className={css.carton}
        />
        <Label request={request} />
      </div>
    </div>
  );
}
