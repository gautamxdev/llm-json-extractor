import {
  APICallError,
  NoObjectGeneratedError,
  generateObject,
  type LanguageModelUsage,
} from "ai";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/extract/route";
import { failureMessages, inputMessages } from "@/lib/messages";
import { resetRateLimits } from "@/lib/rate-limit";

vi.mock("ai", async () => {
  const actual = await vi.importActual<typeof import("ai")>("ai");
  return {
    ...actual,
    generateObject: vi.fn(),
  };
});

const job = {
  title: "Design intern",
  organization: "Northwind",
  location: "Bengaluru",
  remote: "hybrid",
  stipend: { min: 25000, max: 35000, currency: "INR", period: "month" },
  duration: "12 weeks",
  openings: 2,
  deadline: "2026-04-15",
  requirements: ["Portfolio"],
  responsibilities: ["Prototype pages"],
  apply_url: "https://northwind.example/interns",
  confidence: 0.82,
};

function makeRequest(
  body: unknown,
  options?: { query?: string; ip?: string; headers?: Record<string, string>; raw?: string },
): Request {
  return new Request(`http://localhost/api/extract${options?.query ?? ""}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": options?.ip ?? "203.0.113.8",
      ...options?.headers,
    },
    body: options?.raw ?? JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.mocked(generateObject).mockReset();
  resetRateLimits();
  process.env.AI_MODEL = "deepseek-chat";
  process.env.LLM_TIMEOUT_MS = "15000";
  process.env.RATE_LIMIT_MAX = "30";
  process.env.RATE_LIMIT_WINDOW_MS = "60000";
  process.env.MAX_TEXT_CHARS = "12000";
});

describe("POST /api/extract", () => {
  it("returns schema-checked JSON, the model, and elapsed time", async () => {
    vi.mocked(generateObject).mockResolvedValue({ object: job } as never);

    const response = await POST(
      makeRequest({ text: "Design intern at Northwind in Bengaluru.", mode: "job" }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ ok: true, data: job, model: "deepseek-chat" });
    expect(body.ms).toEqual(expect.any(Number));
    expect(body.error).toBeUndefined();

    const call = vi.mocked(generateObject).mock.calls[0]?.[0];
    expect(call).toMatchObject({
      schemaName: "JobPost",
      temperature: 0,
    });
    expect(call?.model).toMatchObject({ provider: "deepseek.chat", modelId: "deepseek-chat" });
    expect(call?.abortSignal).toBeInstanceOf(AbortSignal);
    expect(call?.prompt).toContain("Design intern at Northwind");
    expect(`${call?.system ?? ""} ${call?.prompt ?? ""}`.toLowerCase()).toContain("json");
  });

  it("rejects empty, whitespace, missing mode, bad mode, and oversized text", async () => {
    const cases: { body: unknown; message: string }[] = [
      { body: { text: "", mode: "job" }, message: inputMessages.empty },
      { body: { text: "   \n", mode: "job" }, message: inputMessages.empty },
      { body: { text: "A role", mode: 4 }, message: inputMessages.badMode },
      { body: { text: "A role" }, message: inputMessages.missingMode },
      { body: { mode: "job" }, message: inputMessages.notString },
      { body: ["nope"], message: inputMessages.badJson },
      { body: { text: "A role", mode: "poem" }, message: inputMessages.badMode },
      {
        body: { text: "a".repeat(12_001), mode: "auto" },
        message: inputMessages.tooLong(12_001, 12_000),
      },
    ];

    for (const [index, item] of cases.entries()) {
      const response = await POST(makeRequest(item.body, { ip: `203.0.113.${index + 1}` }));
      const body = await response.json();
      expect(response.status).toBe(400);
      expect(body).toEqual({
        ok: false,
        error: { code: "INVALID_INPUT", message: item.message, retryable: false },
      });
    }

    expect(generateObject).not.toHaveBeenCalled();
  });

  it("rejects a body that is not JSON", async () => {
    const response = await POST(makeRequest(null, { raw: "not-json", ip: "203.0.113.40" }));
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error).toEqual({
      code: "INVALID_INPUT",
      message: inputMessages.badJson,
      retryable: false,
    });
    expect(generateObject).not.toHaveBeenCalled();
  });

  it("returns 504 when the model never settles", async () => {
    process.env.LLM_TIMEOUT_MS = "80";
    vi.mocked(generateObject).mockImplementation(
      () => new Promise(() => undefined) as ReturnType<typeof generateObject>,
    );

    const started = Date.now();
    const response = await POST(makeRequest({ text: "Please extract this.", mode: "event" }));
    const body = await response.json();

    expect(response.status).toBe(504);
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(body).toEqual({
      ok: false,
      error: {
        code: "LLM_TIMEOUT",
        message: failureMessages.timeout,
        retryable: true,
      },
    });
    expect(JSON.stringify(body)).not.toContain("AbortError");
    expect(vi.mocked(generateObject).mock.calls[0]?.[0].abortSignal).toBeInstanceOf(AbortSignal);
  });

  it("returns 504 for the timeout demo without calling the model", async () => {
    process.env.LLM_TIMEOUT_MS = "40";
    vi.mocked(generateObject).mockResolvedValue({ object: job } as never);

    const byQuery = await POST(
      makeRequest({ text: "demo", mode: "auto" }, { query: "?simulate=timeout", ip: "203.0.113.50" }),
    );
    const byHeader = await POST(
      makeRequest(
        { text: "demo", mode: "auto" },
        { ip: "203.0.113.51", headers: { "x-simulate": "timeout" } },
      ),
    );

    expect(byQuery.status).toBe(504);
    expect(await byQuery.json()).toMatchObject({
      ok: false,
      error: { code: "LLM_TIMEOUT", retryable: true },
    });
    expect(byHeader.status).toBe(504);
    expect(generateObject).not.toHaveBeenCalled();
  });

  it("returns 502 when the model output misses the schema", async () => {
    vi.mocked(generateObject).mockResolvedValue({ object: { title: 5 } } as never);

    const response = await POST(makeRequest({ text: "Some posting", mode: "job" }, { ip: "203.0.113.60" }));
    const body = await response.json();

    expect(response.status).toBe(502);
    expect(body.error.code).toBe("INVALID_OUTPUT");
    expect(body.error.retryable).toBe(true);
    expect(body.error.message).toBe(failureMessages.invalidOutput);
  });

  it("returns 502 when the model throws NoObjectGeneratedError", async () => {
    const usage: LanguageModelUsage = {
      inputTokens: 1,
      inputTokenDetails: {
        noCacheTokens: 1,
        cacheReadTokens: undefined,
        cacheWriteTokens: undefined,
      },
      outputTokens: 1,
      outputTokenDetails: {
        textTokens: 1,
        reasoningTokens: undefined,
      },
      totalTokens: 2,
    };
    vi.mocked(generateObject).mockRejectedValue(
      new NoObjectGeneratedError({
        response: { id: "resp_test", timestamp: new Date(), modelId: "deepseek-chat" },
        usage,
        finishReason: "error",
      }),
    );

    const response = await POST(makeRequest({ text: "Some posting", mode: "job" }, { ip: "203.0.113.61" }));
    expect((await response.json()).error.code).toBe("INVALID_OUTPUT");
    expect(response.status).toBe(502);
  });

  it("maps a rejected or unpaid provider key to UPSTREAM_AUTH", async () => {
    const missing = new Error("No API key provided");
    missing.name = "AI_LoadAPIKeyError";
    vi.mocked(generateObject).mockRejectedValue(missing);

    const missingRes = await POST(
      makeRequest({ text: "Some posting", mode: "job" }, { ip: "203.0.113.71" }),
    );
    expect(missingRes.status).toBe(502);
    expect(await missingRes.json()).toEqual({
      ok: false,
      error: { code: "UPSTREAM_AUTH", message: failureMessages.auth, retryable: false },
    });

    vi.mocked(generateObject).mockRejectedValue(
      new APICallError({
        message: "Insufficient Balance",
        url: "https://api.deepseek.com/chat/completions",
        requestBodyValues: {},
        statusCode: 402,
      }),
    );
    const unpaid = await POST(
      makeRequest({ text: "Some posting", mode: "job" }, { ip: "203.0.113.72" }),
    );
    const unpaidBody = await unpaid.json();
    expect(unpaid.status).toBe(502);
    expect(unpaidBody.error.code).toBe("UPSTREAM_AUTH");
    expect(unpaidBody.error.message).toContain("no credit");
  });

  it("maps an upstream 429 to its own code", async () => {
    vi.mocked(generateObject).mockRejectedValue(
      new APICallError({
        message: "rate limit",
        url: "https://api.deepseek.com/chat/completions",
        requestBodyValues: {},
        statusCode: 429,
      }),
    );

    const response = await POST(makeRequest({ text: "Some posting", mode: "receipt" }, { ip: "203.0.113.70" }));
    const body = await response.json();

    expect(response.status).toBe(429);
    expect(body.error).toEqual({
      code: "UPSTREAM_RATE_LIMIT",
      message: failureMessages.upstreamRate,
      retryable: true,
    });
    expect(body.error.message).not.toContain("rate limit");
  });

  it("rate limits repeated calls from one address", async () => {
    process.env.RATE_LIMIT_MAX = "2";
    vi.mocked(generateObject).mockResolvedValue({ object: job } as never);
    const ip = "198.51.100.14";

    expect((await POST(makeRequest({ text: "one", mode: "job" }, { ip }))).status).toBe(200);
    expect((await POST(makeRequest({ text: "two", mode: "job" }, { ip }))).status).toBe(200);
    const blocked = await POST(makeRequest({ text: "three", mode: "job" }, { ip }));
    const body = await blocked.json();

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    expect(body.error).toMatchObject({ code: "RATE_LIMITED", retryable: true });
  });
});
