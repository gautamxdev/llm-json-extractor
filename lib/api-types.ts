export const ERROR_CODES = [
  "INVALID_INPUT",
  "RATE_LIMITED",
  "LLM_TIMEOUT",
  "UPSTREAM_RATE_LIMIT",
  "UPSTREAM_AUTH",
  "INVALID_OUTPUT",
  "UPSTREAM_ERROR",
] as const;

export type ExtractErrorCode = (typeof ERROR_CODES)[number];

export type ExtractErrorBody = {
  ok: false;
  error: {
    code: ExtractErrorCode;
    message: string;
    retryable: boolean;
  };
};

export type ExtractSuccessBody = {
  ok: true;
  data: unknown;
  model: string;
  ms: number;
};

export type ClassifiedError = {
  status: number;
  code: ExtractErrorCode;
  message: string;
  retryable: boolean;
};
