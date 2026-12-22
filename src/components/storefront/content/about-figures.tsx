import Image from "next/image";

import { ABOUT_CARTON } from "@/content/pages/about";
import { PRODUCTS } from "@/content/pages/products";

import { ProductFigure } from "./product-figure";
import { Sheet } from "./sheet";

/** The whole range on one shelf. */
export function ProductRow() {
  return (
    <ul className="flex items-end justify-between gap-x-6">
      {PRODUCTS.items.map(({ code, name }) => (
        <li key={code} className="text-center">
          <ProductFigure code={code} alt="" sizes="16rem" className="h-[calc(11.5*var(--u))]" />
          <p className="text-support mt-8">{name}</p>
        </li>
      ))}
    </ul>
  );
}

/** A carton, and its label large enough to be read. */
export function CartonFigure() {
  const { text, label, fields } = ABOUT_CARTON;
  return (
    <div className="grid grid-cols-9 items-center gap-x-6">
      <figure className="col-span-5 pr-6">
        <Image
          src="/print/carton.webp"
          alt=""
          width={1500}
          height={1080}
          sizes="34rem"
          className="h-auto w-full"
        />
        <figcaption className="text-support mt-3">{text}</figcaption>
      </figure>
      <Sheet title={label} className="col-span-4">
        <ul className="divide-border-default divide-y">
          {fields.map((field, index) => (
            <li key={field} className="grid grid-cols-[7rem_1fr] items-center gap-x-4 py-3">
              <span className="text-support font-medium">{field}</span>
              <span
                aria-hidden="true"
                className="bg-border-default h-2.5"
                style={{ width: `${[60, 95, 35, 80][index] ?? 70}%` }}
              />
            </li>
          ))}
        </ul>
        <span
          aria-hidden="true"
          className="mt-4 block h-14 bg-[repeating-linear-gradient(90deg,var(--stock-ink)_0_3px,transparent_3px_5px,var(--stock-ink)_5px_6px,transparent_6px_11px,var(--stock-ink)_11px_15px,transparent_15px_17px)]"
        />
      </Sheet>
    </div>
  );
}
