import type { z } from "zod";

import type { quoteRequestProgressDtoSchema, quoteRequestProgressStepDtoSchema } from "./schemas";

export type QuoteRequestProgress = z.infer<typeof quoteRequestProgressDtoSchema>;
export type QuoteRequestProgressStep = z.infer<typeof quoteRequestProgressStepDtoSchema>;
