import { ChevronDown } from "lucide-react";
import Image from "next/image";

import { cn } from "@/lib/cn";
import { PRODUCTS, type ProductCode } from "@/content/pages/products";

import { contentContainer } from "./page-frame";
import { ProductFigure } from "./product-figure";

/** The section of a product on the page, also the anchor other pages link to. */
export const productAnchor = (code: ProductCode) => code.toLowerCase().replaceAll("_", "-");

const isBag = (code: ProductCode) => code.startsWith("BAG_");

/**
 * The opening: the six products on one shelf, the bags at full height and the cups before the title. Each is the way
 * to its own section. They stand there from the first frame; the studio lamp is what comes on.
 */
export function ProductLineup() {
  const [first] = PRODUCTS.items;
  return (
    <header
      data-stop=""
      className="page-screen bg-ground-moss text-stock-paper relative flex flex-col justify-end overflow-clip"
    >
      <div className="m-camera absolute inset-0 origin-[45%_75%]">
        <div className="bg-ground-moss-low absolute inset-x-0 bottom-0 h-[8.5rem]" />
        <Image
          src="/print/lamp-wall.webp"
          alt=""
          fill
          priority
          sizes="50vw"
          className="m-lamp-glow object-fill"
        />
        <div className={cn(contentContainer, "relative flex h-full items-end")}>
          <ul className="flex w-full items-end justify-between">
            {PRODUCTS.items.map((product) => (
              <li key={product.code}>
                <a
                  data-turns=""
                  href={`#${productAnchor(product.code)}`}
                  className="group/item focus-visible:ring-stock-paper block rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:outline-none"
                >
                  <ProductFigure
                    code={product.code}
                    alt=""
                    priority
                    sizes="30rem"
                    className={
                      isBag(product.code)
                        ? "h-[clamp(16rem,53svh,calc(25.5*var(--u)))]"
                        : "h-[clamp(10rem,calc(34svh-1.875rem),calc(14.75*var(--u)))]"
                    }
                  />
                  <span className="relative z-2 flex h-[5.75rem] items-center justify-center pb-3">
                    <span className="m-underline border-b border-current/40 font-semibold">
                      {product.name}
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div aria-hidden="true" className="m-lamp-dark pointer-events-none absolute inset-0 z-1" />
      </div>
      <div
        className={cn(
          contentContainer,
          "pointer-events-none absolute inset-x-0 top-[clamp(1.5rem,6svh,4.5rem)] z-3",
        )}
      >
        <h1 className="heading-serif text-[clamp(4rem,10.8svh,6.5rem)] leading-[1.1]">
          {PRODUCTS.title}
        </h1>
        <p className="text-lead mt-3 max-w-[36rem] text-pretty">{PRODUCTS.summary[0]}</p>
      </div>
      {first ? (
        <a
          href={`#${productAnchor(first.code)}`}
          aria-label="Xem tiếp"
          className="focus-visible:ring-stock-paper absolute bottom-1.5 left-1/2 z-3 -translate-x-1/2 rounded-full p-1 opacity-70 transition-opacity hover:opacity-100 focus-visible:ring-2 focus-visible:outline-none"
        >
          <ChevronDown aria-hidden="true" className="size-5" />
        </a>
      ) : null}
    </header>
  );
}
