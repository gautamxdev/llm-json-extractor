"use client";

import { useState, type ReactNode } from "react";

import {
  formatAmount,
  formatConfidence,
  formatDate,
  formatDurationMs,
  formatOpenings,
  formatStipend,
  onlineLabel,
  remoteLabel,
  safeHttpUrl,
  textOrFallback,
} from "@/lib/format";
import type { Mode } from "@/lib/modes";
import { toCard, type CardModel } from "@/lib/present";
import type { EventExtraction, JobExtraction, ReceiptExtraction, UnknownExtraction } from "@/lib/schemas";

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

type ResultPanelProps = {
  phase: "ready" | "loading";
  waitingOnTimeout: boolean;
  elapsedSeconds: number;
  mode: Mode;
  result: Success | null;
  error: ApiError | null;
  onRetry: () => void;
};

export function ResultPanel({
  phase,
  waitingOnTimeout,
  elapsedSeconds,
  mode,
  result,
  error,
  onRetry,
}: ResultPanelProps) {
  return (
    <section aria-live="polite" className="min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium">Result</h2>
        {phase === "loading" ? (
          <p className="font-mono text-xs text-muted">{elapsedSeconds}s</p>
        ) : null}
      </div>

      {phase === "loading" ? (
        <LoadingState waitingOnTimeout={waitingOnTimeout} />
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : result ? (
        <SuccessState mode={mode} result={result} />
      ) : (
        <EmptyState />
      )}
    </section>
  );
}

function EmptyState() {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-surface px-5 py-8">
      <p className="font-display text-2xl tracking-tight">Nothing extracted yet</p>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
        A job card lists title, organization, stipend, deadline, and confidence. Events and
        receipts get their own layout, plus the JSON either way.
      </p>
    </div>
  );
}

function LoadingState({ waitingOnTimeout }: { waitingOnTimeout: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-surface px-5 py-6" aria-busy="true">
      <div className="h-1 overflow-hidden rounded-full bg-chip">
        <div className="extract-bar h-full w-1/3 bg-accent" />
      </div>
      <p className="mt-4 font-medium">
        {waitingOnTimeout ? "Waiting for the timeout" : "Reading the text"}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        {waitingOnTimeout
          ? "The demo holds this request until the server stops it. The model is not called."
          : "Checking the reply against the schema. This usually takes a few seconds."}
      </p>
    </div>
  );
}

function ErrorState({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-danger/30 bg-danger-bg px-5 py-5">
      <p className="font-mono text-xs tracking-wide text-danger">{error.code}</p>
      <h3 className="mt-2 font-display text-2xl tracking-tight">That didn&apos;t go through</h3>
      <p className="mt-2 text-sm leading-relaxed">{error.message}</p>
      {error.retryable ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-full bg-ink px-4 text-sm font-medium text-paper"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

function SuccessState({ mode, result }: { mode: Mode; result: Success }) {
  const card = toCard(mode, result.data);
  const pretty = JSON.stringify(result.data, null, 2);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        <span className="font-mono text-ink">{result.model}</span>
        <span aria-hidden="true"> · </span>
        {formatDurationMs(result.ms)}
      </p>
      {card ? <CardView card={card} /> : <UnreadableCard />}
      <JsonPanel json={pretty} />
    </div>
  );
}

function UnreadableCard() {
  return (
    <p className="rounded-2xl border border-line bg-surface px-5 py-4 text-sm text-muted">
      The JSON is valid enough to show, but it didn&apos;t match a card layout.
    </p>
  );
}

function CardView({ card }: { card: CardModel }) {
  switch (card.kind) {
    case "job":
      return <JobCard data={card.data} />;
    case "event":
      return <EventCard data={card.data} />;
    case "receipt":
      return <ReceiptCard data={card.data} />;
    case "unknown":
      return <UnknownCard data={card.data} />;
    default: {
      const neverCard: never = card;
      return neverCard;
    }
  }
}

function CardShell({
  kicker,
  title,
  meta,
  confidence,
  children,
}: {
  kicker: string;
  title: string;
  meta?: string;
  confidence: number;
  children: ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-line bg-surface px-5 py-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">{kicker}</p>
          <h3 className="mt-1 font-display text-2xl leading-tight tracking-tight text-balance">
            {title}
          </h3>
          {meta ? <p className="mt-1 text-sm text-muted">{meta}</p> : null}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs uppercase tracking-wide text-muted">Confidence</p>
          <p className="font-mono text-sm">{formatConfidence(confidence)}</p>
        </div>
      </div>
      {children}
    </article>
  );
}

function Facts({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs uppercase tracking-wide text-muted">{item.label}</dt>
          <dd className="mt-1 text-sm break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function BulletList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="mt-5">
      <h4 className="text-xs uppercase tracking-wide text-muted">{title}</h4>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-muted">None listed</p>
      ) : (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {items.map((item, index) => (
            <li key={`${index}-${item}`} className="break-words">
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function LinkLine({ href, label }: { href: string | null; label: string }) {
  const safe = safeHttpUrl(href);
  if (!href) return null;
  if (!safe) {
    return <p className="mt-5 text-sm break-all">{href}</p>;
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noreferrer noopener"
      className="mt-5 inline-flex text-sm font-medium underline decoration-line underline-offset-4"
    >
      {label}
    </a>
  );
}

function JobCard({ data }: { data: JobExtraction }) {
  return (
    <CardShell
      kicker="Job"
      title={textOrFallback(data.title, "Untitled role")}
      meta={textOrFallback(data.organization, "Organization not specified")}
      confidence={data.confidence}
    >
      <Facts
        items={[
          { label: "Location", value: textOrFallback(data.location) },
          { label: "Where", value: remoteLabel(data.remote) },
          { label: "Stipend", value: formatStipend(data.stipend) },
          { label: "Duration", value: textOrFallback(data.duration) },
          { label: "Openings", value: formatOpenings(data.openings) },
          { label: "Deadline", value: formatDate(data.deadline) },
        ]}
      />
      <BulletList title="Requirements" items={data.requirements} />
      <BulletList title="Responsibilities" items={data.responsibilities} />
      <LinkLine href={data.apply_url} label="Apply" />
    </CardShell>
  );
}

function EventCard({ data }: { data: EventExtraction }) {
  return (
    <CardShell
      kicker="Event"
      title={textOrFallback(data.title, "Untitled event")}
      meta={textOrFallback(data.organizer, "Organizer not specified")}
      confidence={data.confidence}
    >
      <Facts
        items={[
          { label: "Starts", value: formatDate(data.start) },
          { label: "Ends", value: formatDate(data.end) },
          { label: "Location", value: textOrFallback(data.location) },
          { label: "Format", value: onlineLabel(data.online) },
          { label: "Cost", value: textOrFallback(data.cost) },
        ]}
      />
      {data.description ? (
        <p className="mt-5 text-sm leading-relaxed break-words">{data.description}</p>
      ) : null}
      <LinkLine href={data.url} label="Event link" />
    </CardShell>
  );
}

function ReceiptCard({ data }: { data: ReceiptExtraction }) {
  return (
    <CardShell
      kicker="Receipt"
      title={textOrFallback(data.merchant, "Unknown merchant")}
      meta={formatDate(data.date)}
      confidence={data.confidence}
    >
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {data.items.length === 0 ? (
          <li className="py-3 text-sm text-muted">No line items</li>
        ) : (
          data.items.map((item, index) => (
            <li key={`${index}-${item.name}`} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
              <span className="min-w-0 break-words">
                {item.name}
                {item.qty != null ? <span className="text-muted"> × {item.qty}</span> : null}
              </span>
              <span className="shrink-0 font-mono">
                {item.price == null ? "—" : formatAmount(item.price, data.currency)}
              </span>
            </li>
          ))
        )}
      </ul>
      <Facts
        items={[
          { label: "Subtotal", value: data.subtotal == null ? "—" : formatAmount(data.subtotal, data.currency) },
          { label: "Tax", value: data.tax == null ? "—" : formatAmount(data.tax, data.currency) },
          { label: "Tip", value: data.tip == null ? "—" : formatAmount(data.tip, data.currency) },
          { label: "Total", value: data.total == null ? "—" : formatAmount(data.total, data.currency) },
          { label: "Paid with", value: textOrFallback(data.payment_method) },
        ]}
      />
    </CardShell>
  );
}

function UnknownCard({ data }: { data: UnknownExtraction }) {
  return (
    <CardShell kicker="Unrecognized" title="Not a job, event, or receipt" confidence={data.confidence}>
      <p className="mt-4 text-sm leading-relaxed break-words">{data.summary}</p>
    </CardShell>
  );
}

function JsonPanel({ json }: { json: string }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  async function copy() {
    const ok = await copyText(json);
    setCopyFailed(!ok);
    setCopied(ok);
    if (ok) {
      window.setTimeout(() => setCopied(false), 1600);
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl bg-json text-json-ink">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <h3 className="text-xs font-medium uppercase tracking-[0.16em] text-json-ink/70">JSON</h3>
        <button
          type="button"
          onClick={() => void copy()}
          className="rounded-full bg-json-ink/10 px-3 py-1.5 text-xs font-medium text-json-ink"
        >
          {copied ? "Copied" : copyFailed ? "Copy failed" : "Copy"}
        </button>
      </div>
      <pre tabIndex={0} className="max-h-[28rem] overflow-auto px-4 pb-4 text-[13px] leading-6">
        <code>{json}</code>
      </pre>
    </div>
  );
}

async function copyText(value: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = value;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.left = "-9999px";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}
