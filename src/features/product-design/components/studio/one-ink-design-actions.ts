import {
  designInAnotherInk,
  designInColour,
  designInOneInk,
  firstInk,
  isWhiteStock,
  type Hex,
  type InkPlan,
} from "../../engine";
import { oneInkPictures } from "./one-ink-pictures";
import type { StudioServices } from "./studio-context";

// "Số màu in": the whole design in many colours, or in one ink. What comes into a design in one ink takes that ink too
// (`useOneInkDesign`).

type Services = Pick<StudioServices, "editor" | "template" | "images">;

/** How a design on this product is printed in the one ink `color`. */
export function inkPlan({ template, images }: Omit<Services, "editor">, color: Hex): InkPlan {
  const pictures = oneInkPictures(images);
  return {
    color,
    whiteStock: isWhiteStock(template),
    settingOf: (el, ink) => pictures.settingOf(el, ink),
  };
}

/** Prints the whole design in one ink: the dark one it uses already, or black. */
export const printDesignInOneInk = (services: Services) =>
  services.editor.apply((doc) =>
    doc.oneInk ? doc : designInOneInk(doc, inkPlan(services, firstInk(doc))),
  );

export const printDesignInColour = ({ editor }: Pick<Services, "editor">) =>
  editor.apply(designInColour);

export const setDesignInk = ({ editor }: Pick<Services, "editor">, color: Hex) =>
  editor.apply((doc) => designInAnotherInk(doc, color));
