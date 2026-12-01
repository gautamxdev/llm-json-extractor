import {
  APICallError,
  JSONParseError,
  LoadAPIKeyError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  NoSuchModelError,
  TypeValidationError,
} from "ai";

import type { ClassifiedError } from "@/lib/api-types";
import { failureMessages } from "@/lib/messages";

const invalidOutput: ClassifiedError = {
  status: 502,
  code: "INVALID_OUTPUT",
  message: failureMessages.invalidOutput,
  retryable: true,
};

const timeout: ClassifiedError = {
  status: 504,
  code: "LLM_TIMEOUT",
  message: failureMessages.timeout,
  retryable: true,
};

const auth: ClassifiedError = {
  status: 502,
  code: "UPSTREAM_AUTH",
  message: failureMessages.auth,
  retryable: false,
};

const upstream: ClassifiedError = {
  status: 502,
  code: "UPSTREAM_ERROR",
  message: failureMessages.upstream,
  retryable: true,
};

function chain(error: unknown): unknown[] {
  const list: unknown[] = [];
  const seen = new Set<unknown>();
  let current: unknown = error;

  while (current && typeof current === "object" && !seen.has(current) && list.length < 5) {
    seen.add(current);
    list.push(current);
    if (!("cause" in current)) break;
    current = current.cause;
  }

  return list;
}

function errorName(error: unknown): string {
  if (error instanceof Error) return error.name;
  if (error && typeof error === "object" && "name" in error) return String(error.name);
  return "";
}

function isAbort(error: unknown): boolean {
  const name = errorName(error);
  return name === "AbortError" || name === "TimeoutError";
}

function statusCode(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("statusCode" in error)) return undefined;
  return typeof error.statusCode === "number" ? error.statusCode : undefined;
}

export function classifyError(error: unknown): ClassifiedError {
  const items = chain(error);

  if (items.some(isAbort)) return timeout;

  for (const item of items) {
    const name = errorName(item);

    if (
      LoadAPIKeyError.isInstance(item) ||
      name === "AI_LoadAPIKeyError" ||
      name === "GatewayAuthenticationError"
    ) {
      return auth;
    }

    if (name === "GatewayRateLimitError") {
      return {
        status: 429,
        code: "UPSTREAM_RATE_LIMIT",
        message: failureMessages.upstreamRate,
        retryable: true,
      };
    }

    if (
      NoSuchModelError.isInstance(item) ||
      name === "AI_NoSuchModelError" ||
      name === "GatewayModelNotFoundError"
    ) {
      return {
        status: 502,
        code: "UPSTREAM_ERROR",
        message: failureMessages.model,
        retryable: false,
      };
    }

    if (
      NoObjectGeneratedError.isInstance(item) ||
      NoOutputGeneratedError.isInstance(item) ||
      TypeValidationError.isInstance(item) ||
      JSONParseError.isInstance(item) ||
      name === "AI_NoObjectGeneratedError" ||
      name === "AI_NoOutputGeneratedError" ||
      name === "AI_TypeValidationError" ||
      name === "AI_JSONParseError"
    ) {
      return invalidOutput;
    }

    if (APICallError.isInstance(item) || name === "AI_APICallError") {
      const status = APICallError.isInstance(item) ? item.statusCode : statusCode(item);
      if (status === 429) {
        return {
          status: 429,
          code: "UPSTREAM_RATE_LIMIT",
          message: failureMessages.upstreamRate,
          retryable: true,
        };
      }
      if (status === 401 || status === 403 || status === 402) return auth;
      return upstream;
    }
  }

  return upstream;
}
