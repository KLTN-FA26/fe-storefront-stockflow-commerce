import { defaultTrustItems } from "@/components/storefront/layout";

/** The banner beside a product's specs: what ordering prints from StockFlow brings (the storefront's own promises). */
export function OrderPromiseBanner() {
  return (
    <aside
      aria-label="Đặt in tại StockFlow"
      className="bg-accent/5 border-accent/20 flex flex-col gap-4 rounded-[var(--r-lg)] border p-5"
    >
      <p className="font-display text-ink-primary text-xl font-bold tracking-tight sm:text-2xl">
        Đặt in số lượng lớn,
        <br />
        đúng thiết kế của bạn
      </p>
      <ul className="grid gap-4 sm:grid-cols-2">
        {defaultTrustItems.map(({ icon: Icon, title, desc }) => (
          <li key={title} className="flex items-start gap-3">
            <span className="bg-bg-surface text-accent flex size-10 shrink-0 items-center justify-center rounded-full shadow-[var(--sh-sm)]">
              <Icon aria-hidden className="size-5" />
            </span>
            <span className="min-w-0">
              <span className="text-ink-primary block text-sm font-semibold">{title}</span>
              <span className="text-ink-secondary block text-xs">{desc}</span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
