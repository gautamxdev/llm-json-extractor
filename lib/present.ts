import type { Mode } from "@/lib/modes";
import {
  eventSchema,
  jobSchema,
  receiptSchema,
  unknownSchema,
  type EventExtraction,
  type JobExtraction,
  type ReceiptExtraction,
  type UnknownExtraction,
} from "@/lib/schemas";

export type CardModel =
  | { kind: "job"; data: JobExtraction }
  | { kind: "event"; data: EventExtraction }
  | { kind: "receipt"; data: ReceiptExtraction }
  | { kind: "unknown"; data: UnknownExtraction };

function resolveKind(mode: Mode, data: unknown): CardModel["kind"] {
  if (mode !== "auto") return mode;
  if (!data || typeof data !== "object" || !("kind" in data)) return "unknown";
  const kind = data.kind;
  if (kind === "job" || kind === "event" || kind === "receipt" || kind === "unknown") return kind;
  return "unknown";
}

export function toCard(mode: Mode, data: unknown): CardModel | null {
  const kind = resolveKind(mode, data);
  switch (kind) {
    case "job": {
      const parsed = jobSchema.safeParse(data);
      return parsed.success ? { kind: "job", data: parsed.data } : null;
    }
    case "event": {
      const parsed = eventSchema.safeParse(data);
      return parsed.success ? { kind: "event", data: parsed.data } : null;
    }
    case "receipt": {
      const parsed = receiptSchema.safeParse(data);
      return parsed.success ? { kind: "receipt", data: parsed.data } : null;
    }
    case "unknown": {
      const parsed = unknownSchema.safeParse(data);
      return parsed.success ? { kind: "unknown", data: parsed.data } : null;
    }
    default: {
      const neverKind: never = kind;
      return neverKind;
    }
  }
}
