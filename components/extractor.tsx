"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { ResultPanel } from "@/components/result-panel";
import { examples, type Example } from "@/lib/examples";
import { DEFAULT_MAX_TEXT_CHARS } from "@/lib/limits";
import { MODES, type Mode } from "@/lib/modes";

type ApiError = {
  code: string;
  message: string;
  retryable: boolean;
};

type Success = {
  data: unknown;
  model: string;
  ms: number;
};

const MODE_LABEL: Record<Mode, string> = {
  auto: "Auto",
  job: "Job",
  event: "Event",
  receipt: "Receipt",
};

export function Extractor() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<Mode>("auto");
  const [phase, setPhase] = useState<"ready" | "loading">("ready");
  const [waitingOnTimeout, setWaitingOnTimeout] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [result, setResult] = useState<Success | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      requestId.current += 1;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (phase !== "loading") return;
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - started) / 1000));
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase === "loading" || (!result && !error)) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
  }, [phase, result, error]);

  function applyExample(example: Example) {
    setText(example.text);
    setMode(example.mode);
    setResult(null);
    setError(null);
  }

  async function run(simulate: boolean) {
    const id = requestId.current + 1;
    requestId.current = id;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const deadline = window.setTimeout(() => controller.abort(), 50_000);

    setPhase("loading");
    setWaitingOnTimeout(simulate);
    setElapsedSeconds(0);
    setError(null);
    setResult(null);

    const payloadText = text.trim() || (simulate ? "Timeout demo." : text);

    try {
      const outcome = await requestExtract(payloadText, mode, simulate, controller.signal);
      if (id !== requestId.current) return;
      if (outcome.ok) {
        setResult({ data: outcome.data, model: outcome.model, ms: outcome.ms });
        setError(null);
      } else {
        setResult(null);
        setError(outcome.error);
      }
    } catch (caught) {
      if (id !== requestId.current) return;
      setResult(null);
      setError(clientFailure(caught));
    } finally {
      window.clearTimeout(deadline);
      if (id === requestId.current) {
        setPhase("ready");
        setWaitingOnTimeout(false);
      }
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void run(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void run(false);
    }
  }

  const overLimit = text.length > DEFAULT_MAX_TEXT_CHARS;

  return (
    <div className="grid min-w-0 items-start gap-8 lg:grid-cols-2">
      <form onSubmit={onSubmit} className="min-w-0">
        <fieldset>
          <legend className="text-sm font-medium">Mode</legend>
          <div role="radiogroup" aria-label="Extraction mode" className="mt-2 flex flex-wrap gap-2">
            {MODES.map((item) => {
              const selected = mode === item;
              return (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setMode(item)}
                  className={`h-10 rounded-full px-4 text-sm font-medium ${
                    selected ? "bg-ink text-paper" : "border border-line bg-surface text-ink"
                  }`}
                >
                  {MODE_LABEL[item]}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label htmlFor="source-text" className="mt-6 block text-sm font-medium">
          Source text
        </label>
        <textarea
          id="source-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Paste a job post, an event announcement, or a receipt."
          spellCheck
          className="mt-2 min-h-56 w-full resize-y rounded-2xl border border-line bg-surface px-4 py-3 text-base leading-relaxed"
        />
        <p className={`mt-2 text-xs ${overLimit ? "text-danger" : "text-muted"}`}>
          {text.length.toLocaleString("en")} / {DEFAULT_MAX_TEXT_CHARS.toLocaleString("en")} characters
          <span className="hidden sm:inline"> · Ctrl or Cmd + Enter to extract</span>
        </p>

        <div className="mt-6">
          <p className="text-sm font-medium">Examples</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {examples.map((example) => (
              <button
                key={example.id}
                type="button"
                onClick={() => applyExample(example)}
                className="rounded-2xl border border-line bg-surface px-3 py-3 text-left"
              >
                <span className="block text-sm font-medium">{example.title}</span>
                <span className="mt-1 block text-xs text-muted">{example.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            type="submit"
            disabled={phase === "loading"}
            className="inline-flex h-11 items-center justify-center rounded-full bg-accent px-5 text-sm font-medium text-accent-ink disabled:cursor-not-allowed disabled:opacity-50"
          >
            {phase === "loading" && !waitingOnTimeout ? "Extracting…" : "Extract JSON"}
          </button>
          <button
            type="button"
            disabled={phase === "loading"}
            onClick={() => void run(true)}
            className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-surface px-5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
          >
            {phase === "loading" && waitingOnTimeout ? "Waiting…" : "Preview timeout"}
          </button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted">
          Preview timeout waits for the server limit (15 seconds unless you change it) and then
          shows the error. It does not call the model. Nothing you paste is stored.
        </p>
      </form>

      <div ref={resultRef} className="min-w-0">
        <ResultPanel
          phase={phase}
          waitingOnTimeout={waitingOnTimeout}
          elapsedSeconds={elapsedSeconds}
          mode={mode}
          result={result}
          error={error}
          onRetry={() => void run(false)}
        />
      </div>
    </div>
  );
}

function clientFailure(error: unknown): ApiError {
  const name = error instanceof Error ? error.name : "";
  if (name === "AbortError" || name === "TimeoutError") {
    return {
      code: "LLM_TIMEOUT",
      message: "This request was stopped because it took too long. Try again.",
      retryable: true,
    };
  }
  return {
    code: "REQUEST_FAILED",
    message: "The request didn't finish. Check your connection and try again.",
    retryable: true,
  };
}

async function requestExtract(
  text: string,
  mode: Mode,
  simulate: boolean,
  signal: AbortSignal,
): Promise<{ ok: true; data: unknown; model: string; ms: number } | { ok: false; error: ApiError }> {
  const response = await fetch(simulate ? "/api/extract?simulate=timeout" : "/api/extract", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, mode }),
    signal,
  });

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return {
      ok: false,
      error: {
        code: response.status === 504 ? "LLM_TIMEOUT" : "REQUEST_FAILED",
        message:
          response.status === 504
            ? "The server stopped this request before a result came back. Try again."
            : "The server sent a response I couldn't read. Try again.",
        retryable: true,
      },
    };
  }

  if (isSuccess(payload)) return payload;
  if (isFailure(payload)) return { ok: false, error: payload.error };
  return {
    ok: false,
    error: {
      code: "REQUEST_FAILED",
      message: "The server sent an unexpected response. Try again.",
      retryable: true,
    },
  };
}

function isSuccess(
  value: unknown,
): value is { ok: true; data: unknown; model: string; ms: number } {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return record.ok === true && "data" in record && typeof record.model === "string" && typeof record.ms === "number";
}

function isFailure(value: unknown): value is { ok: false; error: ApiError } {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if (record.ok !== false || !record.error || typeof record.error !== "object") return false;
  const error = record.error as Record<string, unknown>;
  return typeof error.code === "string" && typeof error.message === "string" && typeof error.retryable === "boolean";
}
