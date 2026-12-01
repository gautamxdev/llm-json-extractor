import { Extractor } from "@/components/extractor";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="h-1 bg-accent" aria-hidden="true" />
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-8 sm:px-6 sm:py-12">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted">
            Structured output
          </p>
          <div className="max-w-2xl">
            <h1 className="font-display text-4xl leading-none tracking-tight text-balance sm:text-5xl">
              Text to JSON
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
              Paste a job post, an event flyer, or a receipt. The server asks a model for
              schema-checked JSON and stops cleanly if the call runs too long.
            </p>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        <Extractor />
      </main>
      <footer className="border-t border-line">
        <p className="mx-auto w-full max-w-6xl px-4 py-5 text-sm text-muted sm:px-6">
          POST /api/extract · text is not stored
        </p>
      </footer>
    </div>
  );
}
