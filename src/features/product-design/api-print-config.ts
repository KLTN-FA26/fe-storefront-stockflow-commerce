import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { designPath, withSignal } from "./api-request";
import {
  customizationDtoSchema,
  templateDtoSchema,
  variantIdDtoSchema,
  type CustomizationDto,
} from "./print-config-dtos";
import { toPrintConfig } from "./print-config-mappers";
import type { Design, PrintConfig } from "./types";

// The print configuration, which the BE serves as two reads (F-22, F-23); re-exported by `api.ts`.
//  - a variant's, for the launcher and for creating a design: the variant's customization;
//  - a design's, for the studio and the export: the design's own template, beside what the
//    customization says of the variant (its carton spec and whether it can still be designed on).
// The storefront goes by variant (kltn-docs 13 chốt lại 2026-12-02): every slug here is a variant page's.

const variantPath = (slug: string) => `/catalog/variants/${encodeURIComponent(slug)}`;

/**
 * GET /catalog/variants/{slug}/customization: the variant's templates. 404 when the variant is not on the storefront
 * (13 Q8); none listed when it has no active template (Q14).
 */
export async function readCustomization(
  variantSlug: string,
  signal?: AbortSignal,
): Promise<CustomizationDto> {
  const { data } = await api.get<unknown>(
    `${variantPath(variantSlug)}/customization`,
    withSignal(signal),
  );
  return customizationDtoSchema.parse(data);
}

/**
 * The template a variant's customization lists (for `sku` when given, else its first), or the 404 the old
 * print-config read answered.
 */
export function templateOfSku(customization: CustomizationDto, sku?: string) {
  const found = customization.templates.find((template) => !sku || template.sku === sku);
  if (!found) {
    throw new ApiError(404, "PRINT_CONFIG_NOT_FOUND", "This variant has no customization template");
  }
  return found;
}

/**
 * The variant's id, for "Chat với Sale" about it (16 BR-02: the chat's context is named by id, kind VARIANT). The
 * launcher knows the variant only by its slug.
 */
export async function readVariantId(slug: string, signal?: AbortSignal): Promise<string> {
  const { data } = await api.get<unknown>(variantPath(slug), withSignal(signal));
  return variantIdDtoSchema.parse(data).variantId;
}

/**
 * A variant's print configuration, from the product's customization (F-22). A variant the BE does
 * not list has none: it has no template, is no longer ACTIVE, or its product is not published (404
 * `PRINT_CONFIG_NOT_FOUND`, like the read this replaces). One it lists is ACTIVE of a PUBLISHED
 * product. A product that is not customizable is 409 `PRODUCT_NOT_CUSTOMIZABLE`, as the BE says.
 */
export async function getPrintConfig(
  variantSlug: string,
  signal?: AbortSignal,
): Promise<PrintConfig> {
  return printConfigOfSku(await readProductCustomization(variantSlug, signal));
}

/** A variant's customization and its title: what its print configuration is made from. */
export type ProductCustomization = {
  slug: string;
  customization: CustomizationDto;
  title: string;
};

/** The variant's customization, with the title the BE sends beside it (its slug when it sends none). */
export async function readProductCustomization(
  variantSlug: string,
  signal?: AbortSignal,
): Promise<ProductCustomization> {
  const customization = await readCustomization(variantSlug, signal);
  return {
    slug: variantSlug,
    customization,
    title: customization.productTitle?.trim() || variantSlug,
  };
}

/** The variant's print configuration from its customization (see `getPrintConfig`). */
export function printConfigOfSku(
  { slug, customization, title }: ProductCustomization,
  sku?: string,
): PrintConfig {
  const listed = templateOfSku(customization, sku);
  return toPrintConfig({
    template: templateDtoSchema.parse(listed),
    product: { slug, title, status: "PUBLISHED" },
    variantStatus: "ACTIVE",
    hasCartonSpec: listed.hasCartonSpec ?? false,
  });
}

/** A product the customization read refuses to list (not published, not customizable) lists nothing. */
const isNotListed = (error: unknown) =>
  error instanceof ApiError && (error.status === 404 || error.code === "PRODUCT_NOT_CUSTOMIZABLE");

/**
 * The product's status as far as a design needs it. The customization answers only for a PUBLISHED
 * product (404 otherwise), so without it the template read's `designable` decides: BE `designable`
 * implies the product is APPROVED or PUBLISHED, so an approved product not yet listed still takes
 * designs. Neither answer (a BE from before BE-11, or `designable` false): UNPUBLISHED.
 */
function productStatusOf(customization: unknown, designable: boolean | undefined) {
  if (customization) return "PUBLISHED";
  return designable === true ? "APPROVED" : "UNPUBLISHED";
}

/**
 * The print configuration of one design (F-23): the template it is drawn on (the current one for a
 * draft, the frozen one once approved, with its `.glb`) and whether a submission can pass, as the
 * template read says (BE-11, the very rule the submission's preflight uses):
 *  - `variantStatus`: ACTIVE when `designable`, else BLOCKED ("no longer takes designs");
 *  - `hasCartonSpec` as the template read gives it.
 * A backend from before BE-11 sends neither: the customization read stands in (ACTIVE when the
 * variant is listed, its `hasCartonSpec`). `product.status` is PUBLISHED when the customization
 * answered, else APPROVED when `designable` says so, else UNPUBLISHED; `product.title` is the design's own `productName`.
 */
export async function getDesignPrintConfig(
  design: Pick<Design, "id" | "product" | "variant">,
  signal?: AbortSignal,
): Promise<PrintConfig> {
  const { slug, title } = design.product;
  const [template, customization] = await Promise.all([
    api.get<unknown>(designPath(design.id, "/template"), withSignal(signal)),
    // A variant that is gone has no slug to read: it lists nothing, as a 404 would say.
    slug === null
      ? null
      : readCustomization(slug, signal).catch((error: unknown) => {
          if (isNotListed(error)) return null;
          throw error;
        }),
  ]);
  const listed = customization?.templates.find((candidate) => candidate.sku === design.variant.sku);
  // FE-02 §A1: the template read has no print choices; the customization read, already made, lists them.
  const options = listed
    ? templateDtoSchema.shape.printOptions.safeParse(listed.printOptions)
    : null;
  const dto = {
    ...templateDtoSchema.parse(template.data),
    printOptions: options?.success ? options.data : [],
  };
  const designable = dto.designable ?? listed !== undefined;
  return toPrintConfig({
    template: dto,
    product: { slug, title, status: productStatusOf(customization, dto.designable) },
    variantStatus: designable ? "ACTIVE" : "BLOCKED",
    hasCartonSpec: dto.hasCartonSpec ?? listed?.hasCartonSpec ?? false,
  });
}
