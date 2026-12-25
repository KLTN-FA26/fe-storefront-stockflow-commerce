import Image from "next/image";

import { PRODUCTS } from "@/content/pages/products";

const { carton } = PRODUCTS;

/** How an order counts, beside the packing table seen from above. */
export function Carton() {
  return (
    <section
      id={carton.id}
      aria-labelledby={`${carton.id}-title`}
      data-stop=""
      className="page-screen grid scroll-mt-[var(--header-h)] grid-cols-[7fr_5fr]"
    >
      <div className="relative overflow-clip">
        <Image
          src={carton.picture.src}
          alt={carton.picture.alt}
          fill
          // It fills the height, so that is what its width follows from.
          sizes="max(60vw, 160vh)"
          className="object-cover object-right"
        />
      </div>
      <div className="flex max-w-[38rem] flex-col justify-center py-10 pr-[var(--page-x)] pl-16">
        <h2 id={`${carton.id}-title`} className="heading-page text-chapter">
          {carton.title}
        </h2>
        {carton.text.map((text) => (
          <p key={text} className="text-read mt-5 text-pretty">
            {text}
          </p>
        ))}
        <p className="text-support text-ink-secondary mt-8 text-pretty">{carton.note}</p>
      </div>
    </section>
  );
}
