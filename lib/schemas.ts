import { z } from "zod";

import type { Mode } from "@/lib/modes";

const confidence = z
  .number()
  .min(0)
  .max(1)
  .describe("Certainty from 0 to 1, not a percentage.");

export const stipendSchema = z.object({
  min: z.number().nullable().describe("Lowest amount stated, or null."),
  max: z
    .number()
    .nullable()
    .describe("Highest amount stated. Same as min when only one figure is given."),
  currency: z.string().nullable().describe("ISO 4217 code such as USD or INR, or null."),
  period: z
    .enum(["hour", "day", "week", "month", "year", "total", "unspecified"])
    .describe("Pay period. Use unspecified when the text does not say."),
});

export const jobSchema = z.object({
  title: z.string().nullable(),
  organization: z.string().nullable(),
  location: z.string().nullable(),
  remote: z.enum(["remote", "hybrid", "onsite", "unspecified"]),
  stipend: stipendSchema,
  duration: z.string().nullable(),
  openings: z.number().int().nullable(),
  deadline: z.string().nullable().describe("ISO calendar date YYYY-MM-DD, or null."),
  requirements: z.array(z.string()),
  responsibilities: z.array(z.string()),
  apply_url: z.string().nullable(),
  confidence,
});

export const eventSchema = z.object({
  title: z.string().nullable(),
  organizer: z.string().nullable(),
  location: z.string().nullable(),
  online: z.boolean().nullable().describe("True only when the text says the event is online."),
  start: z.string().nullable().describe("ISO date or datetime, or null."),
  end: z.string().nullable().describe("ISO date or datetime, or null."),
  description: z.string().nullable(),
  url: z.string().nullable(),
  cost: z.string().nullable(),
  confidence,
});

export const receiptItemSchema = z.object({
  name: z.string(),
  qty: z.number().nullable(),
  price: z.number().nullable(),
});

export const receiptSchema = z.object({
  merchant: z.string().nullable(),
  date: z.string().nullable().describe("ISO calendar date YYYY-MM-DD, or null."),
  currency: z.string().nullable(),
  items: z.array(receiptItemSchema),
  subtotal: z.number().nullable(),
  tax: z.number().nullable(),
  tip: z.number().nullable(),
  total: z.number().nullable(),
  payment_method: z.string().nullable(),
  confidence,
});

export const unknownSchema = z.object({
  kind: z.literal("unknown"),
  summary: z.string(),
  confidence,
});

export const autoSchema = z.discriminatedUnion("kind", [
  jobSchema.extend({ kind: z.literal("job") }),
  eventSchema.extend({ kind: z.literal("event") }),
  receiptSchema.extend({ kind: z.literal("receipt") }),
  unknownSchema,
]);

export type JobExtraction = z.infer<typeof jobSchema>;
export type EventExtraction = z.infer<typeof eventSchema>;
export type ReceiptExtraction = z.infer<typeof receiptSchema>;
export type UnknownExtraction = z.infer<typeof unknownSchema>;
export type Stipend = z.infer<typeof stipendSchema>;

export function schemaFor(mode: Mode) {
  switch (mode) {
    case "job":
      return jobSchema;
    case "event":
      return eventSchema;
    case "receipt":
      return receiptSchema;
    case "auto":
      return autoSchema;
    default: {
      const neverMode: never = mode;
      throw new Error(`Unknown mode: ${String(neverMode)}`);
    }
  }
}
