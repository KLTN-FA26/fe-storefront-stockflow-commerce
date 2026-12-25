import { ABOUT } from "./pages/about";
import { CANCELLATION } from "./pages/cancellation";
import { CONTACT } from "./pages/contact";
import { DELIVERY } from "./pages/delivery";
import { DESIGN_GUIDE } from "./pages/design-guide";
import { FAQ } from "./pages/faq";
import { MATERIALS } from "./pages/materials";
import { ORDER_PROCESS } from "./pages/order-process";
import { PAYMENT } from "./pages/payment";
import { PRINT_METHODS } from "./pages/print-methods";
import { PRINT_SAMPLES } from "./pages/print-samples";
import { PRIVACY } from "./pages/privacy";
import { PRODUCTS } from "./pages/products";
import { RETURNS } from "./pages/returns";
import { TERMS } from "./pages/terms";

import type { SitePageKey } from "@/constants/site-pages";
import type { PageText } from "./types";

/** What every content page says of itself, and the day its text last changed. */
export const SITE_TEXTS: Readonly<Record<SitePageKey, PageText & { updated?: string }>> = {
  about: ABOUT,
  products: PRODUCTS,
  materials: MATERIALS,
  printMethods: PRINT_METHODS,
  designGuide: DESIGN_GUIDE,
  printSamples: PRINT_SAMPLES,
  orderProcess: ORDER_PROCESS,
  payment: PAYMENT,
  cancellation: CANCELLATION,
  delivery: DELIVERY,
  returns: RETURNS,
  terms: TERMS,
  privacy: PRIVACY,
  faq: FAQ,
  contact: CONTACT,
};
