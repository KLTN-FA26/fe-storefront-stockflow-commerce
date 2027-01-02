import Image from "next/image";

import { PRODUCTS } from "@/content/pages/products";

import { UpdatedLine } from "../page-frame";

const { carton, updated } = PRODUCTS;

/** How an order counts, beside the packing table seen from above. */
export function Carton() {
  return (
    <section
      id={carton.id}
      aria-labelledby={`${carton.id}-title`}
      className="lg:page-screen grid scroll-mt-[var(--header-h)] lg:grid-cols-[7fr_5fr]"
    >
      <div className="relative overflow-clip max-lg:h-64">
        <Image
          src={carton.picture.src}
          alt={carton.picture.alt}
          fill
          // It fills the height, so that is what its width follows from.
          sizes="max(60vw, 160vh)"
          className="object-cover object-right"
        />
      </div>
      <div className="flex max-w-[38rem] flex-col justify-center px-4 py-10 sm:px-6 lg:pr-[var(--page-x)] lg:pl-16">
        <h2 id={`${carton.id}-title`} className="heading-page text-chapter">
          {carton.title}
        </h2>
        {carton.text.map((text) => (
          <p key={text} className="text-read mt-5 text-pretty">
            {text}
          </p>
        ))}
        <UpdatedLine date={updated} className="mt-8" />
      </div>
    </section>
  );
}
