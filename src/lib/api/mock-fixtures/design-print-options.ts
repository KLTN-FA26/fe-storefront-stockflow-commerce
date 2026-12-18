import type { PrintOption } from "@/features/product-design/print-option-schema";

/**
 * The print options the mock customization lists for a template that names none (FE-02 §A1, BE `PrintOption`): one,
 * so the launcher starts a draft without asking, as it does for a variant with a single choice. ASSUMPTION (mock only):
 * screen printing on one side, six colours - the seed's own values of `print_methods`.
 */
export const MOCK_PRINT_OPTIONS: readonly PrintOption[] = [
  {
    methodCode: "SCREEN",
    methodName: "In lụa",
    customerNote: null,
    printLayout: "ONE_SIDE",
    inkMode: "SPOT",
    maxColours: 6,
    whiteInk: true,
    whiteCounts: true,
    whiteUnderbase: true,
    toneMode: "SOLID",
    specialInks: false,
    overLimitPolicy: "BLOCK",
    minOrderQuantity: 1000,
    leadTimeDays: 5,
  },
];

/** The template's options: its own when the fixture names them, else `MOCK_PRINT_OPTIONS`. */
export const printOptionsOf = (config: { printOptions?: readonly PrintOption[] }) =>
  config.printOptions ?? MOCK_PRINT_OPTIONS;

/** Whether `methodCode` + `layout` is one of the template's options (BE: 400 VALIDATION_FAILED `printMethodCode`). */
export const offersChoice = (
  config: { printOptions?: readonly PrintOption[] },
  methodCode: unknown,
  layout: unknown,
) =>
  printOptionsOf(config).some(
    (option) => option.methodCode === methodCode && option.printLayout === layout,
  );
