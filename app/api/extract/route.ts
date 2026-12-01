import type { ExtractErrorBody, ExtractErrorCode } from "@/lib/api-types";
import { failureMessages, inputMessages } from "@/lib/messages";
import { extractFromText, isTimeoutSimulation } from "@/lib/extract";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { declaredBodyTooLarge, parseExtractRequest } from "@/lib/validate";

export const runtime = "nodejs";
export const maxDuration = 60;

function errorResponse(
  status: number,
  code: ExtractErrorCode,
  message: string,
  retryable: boolean,
  headers?: Record<string, string>,
): Response {
  const body: ExtractErrorBody = {
    ok: false,
    error: { code, message, retryable },
  };
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      ...headers,
    },
  });
}

export async function POST(request: Request): Promise<Response> {
  if (declaredBodyTooLarge(request)) {
    return errorResponse(400, "INVALID_INPUT", inputMessages.tooLarge, false);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, "INVALID_INPUT", inputMessages.badJson, false);
  }

  const parsed = parseExtractRequest(body);
  if (!parsed.ok) {
    return errorResponse(400, "INVALID_INPUT", parsed.message, false);
  }

  const limit = checkRateLimit(clientIp(request));
  if (!limit.ok) {
    return errorResponse(429, "RATE_LIMITED", failureMessages.rateLimited, true, {
      "retry-after": String(Math.max(1, Math.ceil(limit.retryAfterMs / 1000))),
    });
  }

  const started = Date.now();
  const result = await extractFromText({
    text: parsed.text,
    mode: parsed.mode,
    simulateTimeout: isTimeoutSimulation(request),
  });

  if (!result.ok) {
    return errorResponse(
      result.error.status,
      result.error.code,
      result.error.message,
      result.error.retryable,
    );
  }

  return Response.json(
    {
      ok: true,
      data: result.data,
      model: result.model,
      ms: Date.now() - started,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
