export const inputMessages = {
  badJson: "Send a JSON object with text and mode.",
  empty: "Paste some text first. An empty box can't be turned into JSON.",
  notString: "Text has to be a string.",
  missingMode: "Include a mode: auto, job, event, or receipt.",
  badMode: "Mode must be one of: auto, job, event, or receipt.",
  tooLarge: "That payload is too big. Keep the text to a single post or receipt.",
  tooLong(length: number, max: number): string {
    return `That text is ${length.toLocaleString("en")} characters. The limit is ${max.toLocaleString("en")}.`;
  },
} as const;

export const failureMessages = {
  timeout:
    "The model took too long to answer, so this request was stopped. Try again, or paste a shorter text.",
  rateLimited: "Too many extractions from this network. Wait a minute and try again.",
  upstreamRate: "The model provider is rate-limiting requests. Wait a moment and try again.",
  auth: "The server could not sign in to the model gateway. On Vercel this uses OIDC automatically. Locally, set AI_GATEWAY_API_KEY.",
  invalidOutput: "The model replied, but the result didn't match the schema. Try again.",
  upstream: "The model service didn't respond successfully. Try again in a moment.",
  model: "The configured model is unavailable. Check AI_MODEL and try again.",
} as const;
