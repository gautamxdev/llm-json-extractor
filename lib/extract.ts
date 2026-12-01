import { deepseek } from "@ai-sdk/deepseek";
import { generateObject } from "ai";

import type { ClassifiedError } from "@/lib/api-types";
import { classifyError } from "@/lib/classify-error";
import { getConfig } from "@/lib/config";
import { failureMessages } from "@/lib/messages";
import type { Mode } from "@/lib/modes";
import {
  autoSchema,
  eventSchema,
  jobSchema,
  receiptSchema,
  schemaFor,
} from "@/lib/schemas";

const invalidOutput: ClassifiedError = {
  status: 502,
  code: "INVALID_OUTPUT",
  message: failureMessages.invalidOutput,
  retryable: true,
};

type ExtractSuccess = { ok: true; data: unknown; model: string };
type ExtractFailure = { ok: false; error: ClassifiedError };

const MODE_HINT: Record<Mode, string> = {
  job: "This text is a job or internship posting. Extract the job fields.",
  event: "This text is an event announcement. Extract the event fields.",
  receipt: "This text is a receipt or bill. Extract the receipt fields.",
  auto: "Decide whether this is a job or internship posting, an event announcement, a receipt, or something else. Set kind to job, event, receipt, or unknown. Use unknown when it is none of those, and put a one-sentence summary there.",
};

function abortError(): Error {
  const error = new Error("The model took too long to answer.");
  error.name = "AbortError";
  return error;
}

function waitForAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    const fail = () => reject(abortError());
    if (signal.aborted) {
      fail();
      return;
    }
    signal.addEventListener("abort", fail, { once: true });
  });
}

async function withDeadline<T>(work: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const controller = new AbortController();
  let settled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const task = work(controller.signal);
  // A model call can reject after the deadline already won. Swallow that late rejection.
  void task.catch(() => undefined);

  return new Promise<T>((resolve, reject) => {
    timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      controller.abort();
      reject(abortError());
    }, ms);
    if (typeof timer === "object" && timer !== null && "unref" in timer) {
      timer.unref();
    }

    task.then(
      (value) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function systemPrompt(): string {
  return [
    "You extract structured data from messy text and reply with a single JSON object.",
    "Copy only facts that are present.",
    "Use null for unknown scalars and empty arrays for lists that are not stated.",
    "Do not invent URLs, dates, amounts, organizations, or requirements.",
    "Dates are ISO calendar dates (YYYY-MM-DD) when only a day is known.",
    "confidence is a number from 0 to 1, not a percentage.",
    "Amounts are JSON numbers, not strings.",
  ].join(" ");
}

async function callModel(input: {
  mode: Mode;
  model: string;
  text: string;
  signal: AbortSignal;
}): Promise<unknown> {
  const shared = {
    model: deepseek(input.model),
    system: systemPrompt(),
    prompt: `${MODE_HINT[input.mode]}\n\nTEXT:\n${input.text}`,
    abortSignal: input.signal,
    maxRetries: 1,
    temperature: 0,
  };

  switch (input.mode) {
    case "job":
      return (await generateObject({ ...shared, schema: jobSchema, schemaName: "JobPost" })).object;
    case "event":
      return (
        await generateObject({
          ...shared,
          schema: eventSchema,
          schemaName: "EventAnnouncement",
        })
      ).object;
    case "receipt":
      return (await generateObject({ ...shared, schema: receiptSchema, schemaName: "Receipt" }))
        .object;
    case "auto":
      return (
        await generateObject({
          ...shared,
          schema: autoSchema,
          schemaName: "DetectedDocument",
        })
      ).object;
    default: {
      const neverMode: never = input.mode;
      throw new Error(`Unknown mode: ${String(neverMode)}`);
    }
  }
}

export async function extractFromText(input: {
  text: string;
  mode: Mode;
  simulateTimeout: boolean;
}): Promise<ExtractSuccess | ExtractFailure> {
  const { model, timeoutMs } = getConfig();

  try {
    const object = await withDeadline((signal) => {
      if (input.simulateTimeout) return waitForAbort(signal);
      return callModel({ mode: input.mode, model, text: input.text, signal });
    }, timeoutMs);

    const parsed = schemaFor(input.mode).safeParse(object);
    if (!parsed.success) return { ok: false, error: invalidOutput };

    return { ok: true, data: parsed.data, model };
  } catch (error) {
    const classified = classifyError(error);
    console.error(
      JSON.stringify({
        scope: "extract",
        code: classified.code,
        name: error instanceof Error ? error.name : "unknown",
        status:
          error && typeof error === "object" && "statusCode" in error
            ? error.statusCode
            : undefined,
        detail: error instanceof Error ? error.message.slice(0, 300) : undefined,
      }),
    );
    return { ok: false, error: classified };
  }
}

export function isTimeoutSimulation(request: Request): boolean {
  const url = new URL(request.url);
  if (url.searchParams.get("simulate") === "timeout") return true;
  return request.headers.get("x-simulate") === "timeout";
}
