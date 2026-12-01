**Repo:** https://github.com/gautamxdev/llm-json-extractor
**Live:** LIVE_URL_PLACEHOLDER

## What the AI wrote / what I fixed

- The Next.js scaffold gitignores `.env*`, which also hid `.env.example` — I added `!.env.example` so the sample env file is actually committed.
- A missing local key threw `GatewayAuthenticationError`, and the first version filed that as a generic model failure — I map that error to `UPSTREAM_AUTH` so the page says to set `AI_GATEWAY_API_KEY`.
- AI SDK 7's `generateObject` has no timeout option, and a call that never settles does not reject — I race it against an `AbortSignal` so a stall returns HTTP 504 JSON instead of hanging until the platform kills the function.

## What it does

Paste a job or internship post, an event announcement, or a receipt. Pick Auto, Job, Event, or Receipt. The server calls a model through the Vercel AI Gateway with `generateObject` and a Zod schema, then returns the object. The page shows a readable card and pretty-printed JSON with a copy button. Three examples fill the box in one click.

Nothing is stored. If the model is quiet for too long, the API stops and the page shows a short message with Retry.

## API

`POST /api/extract`

```bash
curl -s -X POST http://localhost:3000/api/extract \
  -H 'content-type: application/json' \
  -d '{"text":"Summer internship at Northwind, Bengaluru. Stipend INR 25000 per month. Apply https://northwind.example/interns","mode":"job"}'
```

Success:

```json
{ "ok": true, "data": { "title": "...", "confidence": 0.8 }, "model": "openai/gpt-4o-mini", "ms": 1200 }
```

`mode` is `auto`, `job`, `event`, or `receipt`. `text` is required, must be non-empty, and defaults to a 12,000 character cap (`MAX_TEXT_CHARS`).

Job objects include `title`, `organization`, `location`, `remote`, `stipend` (`min`, `max`, `currency`, `period`), `duration`, `openings`, `deadline` (ISO date or null), `requirements`, `responsibilities`, `apply_url`, and `confidence`. Auto adds a `kind` of `job`, `event`, `receipt`, or `unknown`.

## Error codes

| Code | HTTP | Retry | When |
| --- | --- | --- | --- |
| `INVALID_INPUT` | 400 | no | Empty text, bad JSON, unknown mode, or over the size cap |
| `RATE_LIMITED` | 429 | yes | Too many requests from one IP (in-memory, per instance) |
| `LLM_TIMEOUT` | 504 | yes | The model did not finish before `LLM_TIMEOUT_MS` |
| `UPSTREAM_RATE_LIMIT` | 429 | yes | The model provider returned 429 |
| `UPSTREAM_AUTH` | 502 | no | Gateway credentials are missing or rejected |
| `INVALID_OUTPUT` | 502 | yes | The reply did not match the schema |
| `UPSTREAM_ERROR` | 502 | usually | Any other provider or model failure |

The body is always `{ "ok": false, "error": { "code", "message", "retryable" } }`. Messages are plain text. Stack traces are not returned.

## Timeouts

The route arms an `AbortSignal` for `LLM_TIMEOUT_MS` (default 15 seconds, capped at 45 seconds) and races it with `generateObject`. On abort the response is HTTP 504:

```json
{ "ok": false, "error": { "code": "LLM_TIMEOUT", "message": "The model took too long to answer, so this request was stopped. Try again, or paste a shorter text.", "retryable": true } }
```

`maxDuration` is 60 seconds, above that cap, so Vercel returns this JSON instead of a generic platform timeout.

Demo it without spending a model call:

- Button: **Preview timeout** (uses the text in the box, or a one-line sample if the box is empty). It waits out the real limit.
- Query: `POST /api/extract?simulate=timeout`
- Header: `x-simulate: timeout`

```bash
curl -s -X POST 'http://localhost:3000/api/extract?simulate=timeout' \
  -H 'content-type: application/json' \
  -d '{"text":"demo","mode":"auto"}'
```

## Run locally

```bash
cp .env.example .env.local
# Put an AI Gateway key in AI_GATEWAY_API_KEY. Create one in the Vercel dashboard.
npm install
npm run dev
```

| Variable | Required locally | Default |
| --- | --- | --- |
| `AI_GATEWAY_API_KEY` | yes | — |
| `AI_MODEL` | no | `openai/gpt-4o-mini` |
| `LLM_TIMEOUT_MS` | no | `15000` (max `45000`) |
| `MAX_TEXT_CHARS` | no | `12000` (max `20000`) |
| `RATE_LIMIT_MAX` | no | `12` per window |
| `RATE_LIMIT_WINDOW_MS` | no | `60000` |

`npm test`, `npm run lint`, and `npm run build` are the checks.

## Deploy

Import the GitHub repo on Vercel. Framework preset is Next.js. No `vercel.json` and no API key: on Vercel the AI Gateway uses the project's OIDC token. Hobby is enough (`maxDuration` 60 is under the Hobby limit).

Optional env vars are the same as local, except leave `AI_GATEWAY_API_KEY` unset in production. The team needs AI Gateway access (Hobby includes a free credit allowance). After the deployment is live, replace `LIVE_URL_PLACEHOLDER` above with that URL.

The in-memory rate limit is per server instance, not global.
