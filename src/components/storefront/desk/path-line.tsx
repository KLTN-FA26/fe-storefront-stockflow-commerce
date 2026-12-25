import { DEAL_STEPS, DEAL_STEP_LABEL, stepReached, type DealSteps } from "@/lib/domain/deal-steps";
import { cn } from "@/lib/cn";

/**
 * How far a deal has come, in one line of a list: filled from the first step to the one it stands at, whose number is in
 * words beside it. What is left open on the way (an installment not yet due) is told beside the money.
 */
export function PathLine({ steps, className }: { steps: DealSteps; className?: string }) {
  const { number, id } = stepReached(steps);
  return (
    <span
      role="img"
      aria-label={
        id
          ? `Bước ${number} trên ${DEAL_STEPS.length}: ${DEAL_STEP_LABEL[id]}`
          : `Xong cả ${DEAL_STEPS.length} bước`
      }
      className={cn("flex w-full gap-1", className)}
    >
      {DEAL_STEPS.map((step, index) => (
        <span
          key={step}
          className={cn(
            "h-1 flex-1 rounded-full",
            index < number ? "bg-accent" : "bg-border-default",
          )}
        />
      ))}
    </span>
  );
}
