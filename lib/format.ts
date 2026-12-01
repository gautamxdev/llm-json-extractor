import type { Stipend } from "@/lib/schemas";

export function formatConfidence(value: number): string {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return `${percent}%`;
}

export function formatDate(value: string | null): string {
  if (!value) return "Not specified";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return value;
  const friendly = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
  const time = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})/.exec(value);
  return time ? `${friendly} · ${time[4]}` : friendly;
}

export function formatAmount(value: number, currency: string | null): string {
  if (currency && /^[A-Z]{3}$/.test(currency)) {
    try {
      return new Intl.NumberFormat("en", { style: "currency", currency }).format(value);
    } catch {
      return `${currency} ${new Intl.NumberFormat("en").format(value)}`;
    }
  }
  const amount = new Intl.NumberFormat("en").format(value);
  return currency ? `${currency} ${amount}` : amount;
}

export function formatStipend(stipend: Stipend): string {
  const { min, max, currency, period } = stipend;
  if (min == null && max == null) return "Not specified";
  const range =
    min != null && max != null && min !== max
      ? `${new Intl.NumberFormat("en").format(min)}–${new Intl.NumberFormat("en").format(max)}`
      : new Intl.NumberFormat("en").format(min ?? max ?? 0);
  const code = currency ? `${currency} ` : "";
  const per = period === "unspecified" ? "" : ` / ${period}`;
  return `${code}${range}${per}`;
}

export function formatOpenings(value: number | null): string {
  if (value == null) return "Not specified";
  return value === 1 ? "1 opening" : `${value} openings`;
}

export function remoteLabel(value: "remote" | "hybrid" | "onsite" | "unspecified"): string {
  switch (value) {
    case "remote":
      return "Remote";
    case "hybrid":
      return "Hybrid";
    case "onsite":
      return "On-site";
    case "unspecified":
      return "Not specified";
    default: {
      const neverValue: never = value;
      return neverValue;
    }
  }
}

export function onlineLabel(value: boolean | null): string {
  if (value == null) return "Not specified";
  return value ? "Online" : "In person";
}

export function safeHttpUrl(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" || url.protocol === "http:") return url.toString();
    return null;
  } catch {
    return null;
  }
}

export function formatDurationMs(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function textOrFallback(value: string | null, fallback = "Not specified"): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : fallback;
}
