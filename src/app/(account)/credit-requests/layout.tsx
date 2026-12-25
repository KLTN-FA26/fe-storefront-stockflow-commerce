/**
 * `/credit-requests/*` sits outside `/account` only because the BE notification links `/credit-requests/{id}` (handoff
 * A4); it shows on the same ground.
 */
export { default } from "../account/layout";
