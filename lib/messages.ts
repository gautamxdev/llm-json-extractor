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
  auth: "The model provider rejected the API key or has no credit left. Check DEEPSEEK_API_KEY and the DeepSeek account balance.",
  invalidOutput: "The model replied, but the result didn't match the schema. Try again.",
  upstream: "The model service didn't respond successfully. Try again in a moment.",
  model: "The configured model is unavailable. Check AI_MODEL and try again.",
} as const;
