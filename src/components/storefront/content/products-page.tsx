import Image from "next/image";

import { cn } from "@/lib/cn";
import { PRODUCTS, type ProductGroup } from "@/content/pages/products";

import { ContentTable } from "./content-blocks";
import { contentContainer, PageHeading, RelatedLinks } from "./page-frame";
import { ProductShot } from "./product-shot";
import { RichText } from "./rich-text";

const sectionTitle = "heading-serif text-section text-ink-primary";

/** The two products of a group side by side, each with its name and what its surface is good for. */
function GroupWords({ group, className }: { group: ProductGroup; className?: string }) {
  return (
    <div className={className}>
      {group.products.map((product) => (
        <div key={product.code}>
          <h3 className="text-lg font-semibold">{product.name}</h3>
          <p className="text-read mt-1 text-pretty opacity-90">{product.text}</p>
        </div>
      ))}
    </div>
  );
}

const groupTitle = "heading-serif text-[2.75rem] leading-[3.5rem]";
const anchor = "scroll-mt-[var(--header-h)]";

/**
 * The products page: the goods themselves first and large, on grounds of the inks they are printed with - the paper
 * cups across the whole window, then the plastic cups and the bags beside each other - and after them how an order
 * counts and what the price holds.
 */
export function ProductsPage() {
  const [paper, plastic, bags] = PRODUCTS.groups;
  return (
    <>
      <PageHeading title={PRODUCTS.title} summary={PRODUCTS.summary} />

      <section
        id={paper.id}
        aria-labelledby={`${paper.id}-title`}
        className={cn(anchor, "bg-print-coffee text-stock-paper overflow-hidden")}
      >
        <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6")}>
          <div className="col-span-5 self-center py-14">
            <h2 id={`${paper.id}-title`} className={groupTitle}>
              {paper.title}
            </h2>
            <GroupWords group={paper} className="mt-6 max-w-[27rem] space-y-6" />
          </div>
          <div className="relative col-span-7 h-[35rem]">
            <ProductShot
              {...paper.products[1]}
              className="absolute -right-10 -bottom-8 h-[35rem]"
            />
            <ProductShot
              {...paper.products[0]}
              priority
              className="absolute -bottom-14 left-0 h-[44rem]"
            />
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2">
        <section
          id={plastic.id}
          aria-labelledby={`${plastic.id}-title`}
          className={cn(anchor, "bg-print-indigo text-stock-paper flex justify-end")}
        >
          <div className="w-full max-w-[calc(var(--page-w)/2)] pt-12 pr-12 pb-14 pl-[var(--page-x)]">
            <h2 id={`${plastic.id}-title`} className={groupTitle}>
              {plastic.title}
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-x-8">
              {plastic.products.map((product) => (
                <ProductShot key={product.code} {...product} className="w-full" />
              ))}
            </div>
            <GroupWords group={plastic} className="mt-4 grid grid-cols-2 gap-x-8" />
          </div>
        </section>
        <section
          id={bags.id}
          aria-labelledby={`${bags.id}-title`}
          className={cn(anchor, "bg-print-moss text-stock-paper")}
        >
          <div className="w-full max-w-[calc(var(--page-w)/2)] pt-12 pr-[var(--page-x)] pb-14 pl-12">
            <h2 id={`${bags.id}-title`} className={groupTitle}>
              {bags.title}
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-x-8">
              {bags.products.map((product) => (
                <ProductShot key={product.code} {...product} className="w-full" />
              ))}
            </div>
            <GroupWords group={bags} className="mt-4 grid grid-cols-2 gap-x-8" />
          </div>
        </section>
      </div>

      <div className={cn(contentContainer, "pt-4")}>
        <p className="text-ink-tertiary text-note">{PRODUCTS.sampleNote}</p>
      </div>

      <section
        id={PRODUCTS.carton.id}
        aria-labelledby={`${PRODUCTS.carton.id}-title`}
        className={cn(contentContainer, anchor, "grid grid-cols-12 items-center gap-x-6 pt-16")}
      >
        <div className="relative col-span-7 aspect-[16/9]">
          <Image
            src={PRODUCTS.carton.picture.src}
            alt={PRODUCTS.carton.picture.alt}
            fill
            sizes="55vw"
            className="object-cover"
          />
        </div>
        <div className="col-span-5 pl-10">
          <h2 id={`${PRODUCTS.carton.id}-title`} className={sectionTitle}>
            {PRODUCTS.carton.title}
          </h2>
          <div className="text-read text-ink-primary mt-4 space-y-4">
            {PRODUCTS.carton.text.map((text) => (
              <p key={text}>{text}</p>
            ))}
          </div>
        </div>
      </section>

      <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6 py-20")}>
        <section
          id={PRODUCTS.price.id}
          aria-labelledby={`${PRODUCTS.price.id}-title`}
          className={cn(anchor, "col-span-7")}
        >
          <h2 id={`${PRODUCTS.price.id}-title`} className={sectionTitle}>
            {PRODUCTS.price.title}
          </h2>
          <div className="mt-4">
            <ContentTable
              caption={PRODUCTS.price.caption}
              head={["Khoản", "Trên báo giá"]}
              rows={PRODUCTS.price.rows}
            />
          </div>
          <p className="text-ink-secondary mt-4 text-[0.9375rem]">{PRODUCTS.price.foot}</p>
        </section>
        <section
          id={PRODUCTS.models.id}
          aria-labelledby={`${PRODUCTS.models.id}-title`}
          className={cn(anchor, "col-span-5 pl-10")}
        >
          <h2 id={`${PRODUCTS.models.id}-title`} className={sectionTitle}>
            {PRODUCTS.models.title}
          </h2>
          <p className="text-read text-ink-primary mt-4">
            <RichText text={PRODUCTS.models.text} />
          </p>
        </section>
      </div>
      <RelatedLinks links={PRODUCTS.related} />
    </>
  );
}
