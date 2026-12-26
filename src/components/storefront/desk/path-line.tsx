import { ORDER_WAY, placeSaid, type OrderPlace } from "@/lib/domain/order-way";
import { cn } from "@/lib/cn";

/**
 * How far a deal has come, in one line of a list: filled from the first stage of its way to the one it stands at, whose
 * number is in words beside it. What is left open on the way (an installment not yet due) is told beside the money.
 */
export function PathLine({ place, className }: { place: OrderPlace; className?: string }) {
  return (
    <span role="img" aria-label={placeSaid(place)} className={cn("flex w-full gap-1", className)}>
      {ORDER_WAY.map((stage, index) => (
        <span
          key={stage}
          className={cn(
            "h-1 flex-1 rounded-full",
            index < place.reached ? "bg-accent" : "bg-border-default",
          )}
        />
      ))}
    </span>
  );
}
