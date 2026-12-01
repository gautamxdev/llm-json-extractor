import {
  DEFAULT_MAX_TEXT_CHARS,
  DEFAULT_MODEL,
  DEFAULT_RATE_LIMIT_MAX,
  DEFAULT_RATE_LIMIT_WINDOW_MS,
  DEFAULT_TIMEOUT_MS,
  MAX_TIMEOUT_MS,
} from "@/lib/limits";

function positiveInt(name: string, fallback: number, cap?: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 1) return fallback;
  const rounded = Math.floor(value);
  return cap ? Math.min(rounded, cap) : rounded;
}

export function getConfig() {
  const model = process.env.AI_MODEL?.trim() || DEFAULT_MODEL;
  return {
    model,
    timeoutMs: positiveInt("LLM_TIMEOUT_MS", DEFAULT_TIMEOUT_MS, MAX_TIMEOUT_MS),
    maxTextChars: positiveInt("MAX_TEXT_CHARS", DEFAULT_MAX_TEXT_CHARS, 20_000),
    rateLimitMax: positiveInt("RATE_LIMIT_MAX", DEFAULT_RATE_LIMIT_MAX),
    rateLimitWindowMs: positiveInt("RATE_LIMIT_WINDOW_MS", DEFAULT_RATE_LIMIT_WINDOW_MS),
  };
}
