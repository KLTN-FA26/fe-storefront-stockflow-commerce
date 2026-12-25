interface TimelineItem {
  id: string;
  label: string;
  time?: string;
  description?: string;
}

/** What happened to an order, oldest first: one line runs through its days, and the last of them is the one it stands at. */
export function OrderTimeline({ items }: { items: readonly TimelineItem[] }) {
  return (
    <ol className="text-note">
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <li key={item.id} className="relative pb-4 pl-6 last:pb-0">
            {last ? null : (
              <span
                aria-hidden="true"
                className="bg-border-strong absolute top-2.5 bottom-[-0.625rem] left-[0.3125rem] w-px"
              />
            )}
            <span
              aria-hidden="true"
              className={
                last
                  ? "bg-accent absolute top-1.5 left-0 size-3 rounded-full"
                  : "border-border-strong bg-bg-base absolute top-1.5 left-0 size-3 rounded-full border"
              }
            />
            <p className="font-semibold">{item.label}</p>
            {item.description ? <p>{item.description}</p> : null}
            {item.time ? (
              <time className="text-ink-secondary tabular-nums">{item.time}</time>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
