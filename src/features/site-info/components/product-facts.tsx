"use client";

import { ContentLink } from "@/components/storefront/content";

import { usePrintFacts } from "../queries";
import { productFacts } from "../selectors";

const term = "text-note opacity-90";

/**
 * On the products page: how one product is printed, with what each method asks for, and the sizes that have a
 * template. Everything is the back end's (`GET /public/print-facts`). It stands on a product's own ground, so it takes
 * its colour from there.
 */
export function ProductTypeFacts({ code }: { code: string }) {
  const { data, isPending } = usePrintFacts();
  const facts = productFacts(data, code);
  if (isPending) {
    return (
      <p role="status" className="text-note opacity-90">
        Đang tải cách in của loại này.
      </p>
    );
  }
  if (!facts || facts.methods.length === 0) {
    return (
      <p className="text-[0.9375rem] leading-6">
        Chưa tải được cách in của loại này. Xem{" "}
        <ContentLink href="/phuong-phap-in" plain>
          Cách in
        </ContentLink>
        .
      </p>
    );
  }
  return (
    <dl className="text-[0.9375rem] leading-6">
      <dt className={term}>In được bằng</dt>
      <dd className="mt-1">
        <ul>
          {facts.methods.map((method) => (
            <li
              key={method.code}
              className="grid grid-cols-[8rem_9rem_1fr] border-t border-current/25 py-1.5 tabular-nums"
            >
              <span className="font-semibold">{method.name}</span>
              <span>{method.quantity}</span>
              <span>{method.days}</span>
            </li>
          ))}
        </ul>
      </dd>
      {facts.sizes.length > 0 ? (
        <>
          <dt className={`${term} mt-3`}>Cỡ đã có khuôn</dt>
          <dd className="font-semibold">{facts.sizes.join(", ")}</dd>
        </>
      ) : null}
    </dl>
  );
}
