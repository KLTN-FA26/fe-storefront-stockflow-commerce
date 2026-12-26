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

/**
 * The box's two ways to print, as the BE offers them for a six-face box: its lid alone, screen printed, or all six
 * faces in offset - so the launcher's choice can be shown on the mock too.
 */
export const MOCK_BOX_PRINT_OPTIONS: readonly PrintOption[] = [
  { ...MOCK_PRINT_OPTIONS[0]!, maxColours: 3 },
  {
    methodCode: "OFFSET",
    methodName: "In offset",
    customerNote: null,
    printLayout: "FULL_WRAP",
    inkMode: "PROCESS_SPOT",
    maxColours: 6,
    whiteInk: false,
    whiteCounts: false,
    whiteUnderbase: false,
    toneMode: "PHOTO",
    specialInks: true,
    overLimitPolicy: "BLOCK",
    minOrderQuantity: 2000,
    leadTimeDays: 7,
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
