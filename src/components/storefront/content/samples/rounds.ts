import { type CupInk } from "../../cup-print";
import { INKS, SEASONAL } from "../../home/cup-demo-artwork";

/** Where the trial stands: which free proof lies there, whether one more was asked for, whether it was approved. */
interface Rounds {
  round: 1 | 2;
  over: boolean;
  approved: boolean;
}
export type Answer = "approve" | "reprint" | "restart";

export const START: Rounds = { round: 1, over: false, approved: false };

/** Both free proofs are printed; past them one is only told what comes first. An approval is final. */
export function answered(state: Rounds, answer: Answer): Rounds {
  if (answer === "restart") return START;
  if (state.approved) return state;
  if (answer === "approve") return { ...state, over: false, approved: true };
  return state.round === 1 ? { ...START, round: 2 } : { ...state, over: true };
}

/** The ink the visitor's proof is printed in again: the next one of the same season. */
export function inkAfter(ink: CupInk): CupInk {
  const index = INKS.indexOf(ink);
  const season = index < SEASONAL ? INKS.slice(0, SEASONAL) : INKS.slice(SEASONAL);
  return season[(season.indexOf(ink) + 1) % season.length] ?? ink;
}
