import { getConfig } from "@/lib/config";
import { inputMessages } from "@/lib/messages";
import { isMode, type Mode } from "@/lib/modes";

export type ParsedExtractRequest =
  | { ok: true; text: string; mode: Mode }
  | { ok: false; message: string };

const MAX_BODY_BYTES = 100_000;

export function declaredBodyTooLarge(request: Request): boolean {
  const raw = request.headers.get("content-length");
  if (!raw) return false;
  const size = Number(raw);
  return Number.isFinite(size) && size > MAX_BODY_BYTES;
}

export function parseExtractRequest(body: unknown): ParsedExtractRequest {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: inputMessages.badJson };
  }

  const record = body as { text?: unknown; mode?: unknown };

  if (typeof record.text !== "string") {
    return { ok: false, message: inputMessages.notString };
  }

  const { maxTextChars } = getConfig();
  if (record.text.length > maxTextChars) {
    return { ok: false, message: inputMessages.tooLong(record.text.length, maxTextChars) };
  }

  const text = record.text.trim();
  if (!text) {
    return { ok: false, message: inputMessages.empty };
  }

  if (record.mode === undefined) {
    return { ok: false, message: inputMessages.missingMode };
  }

  if (!isMode(record.mode)) {
    return { ok: false, message: inputMessages.badMode };
  }

  return { ok: true, text, mode: record.mode };
}
